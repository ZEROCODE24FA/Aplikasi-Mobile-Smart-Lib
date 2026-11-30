// =====================================================
// SmartLib UNS — Peminjaman & Pengembalian (Admin)
//
// Endpoint:
//   GET  /api/admin/loans           → list peminjaman + search + filter + pagination
//   POST /api/admin/loans           → buat peminjaman baru (bisnis logic: cek stok)
//   PUT  /api/admin/loans/:id/return → proses pengembalian (bisnis logic: denda otomatis)
//   GET  /api/admin/users           → cari anggota (untuk form peminjaman)
//
// BUSINESS LOGIC (alur bisnis perpustakaan):
//   Pinjam → Dipinjam → Kembali → Denda (kalau telat)
//
//   1. Admin memilih anggota & buku
//   2. Sistem cek stok buku (stok - peminjaman aktif > 0)
//   3. Kalau stok tersedia → buat record peminjaman, due_at = hari ini + 14 hari
//   4. Saat dikembalikan, sistem cek keterlambatan
//   5. Kalau telat → otomatis buat denda (Rp 1.000 × hari keterlambatan)
// =====================================================

import express from "express"
import { expireStalePickups, HOLDING_STATUSES_SQL, pickupCode } from "./pickups.js"

// Konstanta bisnis — ubah di sini kalau aturannya berubah
const LOAN_DURATION_DAYS = 14      // Lama peminjaman default (hari)
const FINE_PER_DAY       = 1000    // Denda per hari keterlambatan (Rupiah)

// Helper: konversi DATE dari MySQL ke string "YYYY-MM-DD"
function toDateString(value) {
  if (!value) return null
  if (typeof value === "string") return value.slice(0, 10)
  if (value instanceof Date) return value.toISOString().slice(0, 10)
  return String(value)
}

// Helper: hitung tanggal hari ini sebagai "YYYY-MM-DD"
function todayString() {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, "0")
  const d = String(now.getDate()).padStart(2, "0")
  return `${y}-${m}-${d}`
}

// Helper: tambah N hari ke tanggal
function addDays(dateStr, days) {
  const date = new Date(dateStr + "T00:00:00")
  date.setDate(date.getDate() + days)
  return toDateString(date)
}

// Helper: hitung selisih hari (positif = terlambat)
function daysDiff(dateA, dateB) {
  const a = new Date(dateA + "T00:00:00")
  const b = new Date(dateB + "T00:00:00")
  return Math.round((a.getTime() - b.getTime()) / 86400000)
}

export function createLoanRoutes({ pool, requireAdmin }) {
  const router = express.Router()

  // --------------------------------------------------
  // GET /api/admin/loans
  //
  // Query params:
  //   search → cari di nama peminjam, email, atau judul buku
  //   status → filter: "dipinjam", "dikembalikan", "terlambat"
  //   page, limit → pagination
  //
  // Menggunakan JOIN ke 3 tabel:
  //   loans JOIN users  (siapa yang pinjam)
  //   loans JOIN books  (buku apa)
  //   loans JOIN admins (admin yang memproses)
  // --------------------------------------------------
  router.get("/loans", requireAdmin, async (request, response, next) => {
    try {
      const page = Math.max(1, parseInt(request.query.page) || 1)
      const limit = Math.min(50, Math.max(1, parseInt(request.query.limit) || 10))
      const offset = (page - 1) * limit
      const search = typeof request.query.search === "string" ? request.query.search.trim() : ""
      const status = typeof request.query.status === "string" ? request.query.status.trim() : ""
      const today = todayString()

      await expireStalePickups(pool)

      const conditions = []
      const params = []

      if (search) {
        conditions.push("(u.full_name LIKE ? OR u.email LIKE ? OR b.title LIKE ?)")
        params.push(`%${search}%`, `%${search}%`, `%${search}%`)
      }

      // Filter status: "dipinjam", "dikembalikan", atau "terlambat" (khusus)
      if (status === "dipinjam") {
        conditions.push("l.status = 'dipinjam'")
      } else if (status === "dikembalikan") {
        conditions.push("l.status = 'dikembalikan'")
      } else if (status === "menunggu_pengambilan") {
        // Permintaan pengambilan dari anggota yang belum diproses petugas
        conditions.push("l.status = 'menunggu_pengambilan'")
      } else if (status === "terlambat") {
        // Terlambat = masih dipinjam DAN sudah lewat tanggal jatuh tempo
        conditions.push("l.status = 'dipinjam' AND l.due_at < ?")
        params.push(today)
      }

      const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : ""

      // Hitung total
      const [countRows] = await pool.query(
        `SELECT COUNT(*) AS total
         FROM loans l
         JOIN users u ON u.id = l.user_id
         JOIN books b ON b.id = l.book_id
         ${where}`,
        params,
      )
      const total = Number(countRows[0].total)

      // Ambil data peminjaman (JOIN 3 tabel + LEFT JOIN fines)
      const [rows] = await pool.query(
        `SELECT l.id, l.user_id, l.book_id, l.admin_id, l.status,
                l.borrowed_at, l.due_at, l.returned_at, l.pickup_expires_at,
                u.full_name   AS borrower,
                u.library_card AS library_card,
                u.email       AS email,
                u.phone       AS phone,
                b.title       AS book_title,
                a.full_name   AS admin_name,
                f.id          AS fine_id,
                f.amount      AS fine_amount,
                f.status      AS fine_status
         FROM loans l
         JOIN users  u ON u.id = l.user_id
         JOIN books  b ON b.id = l.book_id
         LEFT JOIN admins a ON a.id = l.admin_id
         LEFT JOIN fines f ON f.loan_id = l.id
         ${where}
         ORDER BY l.id DESC
         LIMIT ${limit} OFFSET ${offset}`,
        params,
      )

      response.json({
        loans: rows.map((r) => ({
          id: r.id,
          userId: r.user_id,
          bookId: r.book_id,
          adminId: r.admin_id,
          status: r.status,
          borrower: r.borrower,
          libraryCard: r.library_card || "",
          email: r.email,
          phone: r.phone || "",
          bookTitle: r.book_title,
          adminName: r.admin_name || "",
          pickupCode: r.status === "menunggu_pengambilan" ? pickupCode(r.id) : null,
          pickupExpiresAt: r.pickup_expires_at
            ? new Date(r.pickup_expires_at).toISOString()
            : null,
          borrowedAt: toDateString(r.borrowed_at),
          dueAt: toDateString(r.due_at),
          returnedAt: toDateString(r.returned_at),
          fine: r.fine_id
            ? { id: r.fine_id, amount: r.fine_amount, status: r.fine_status }
            : null,
        })),
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
      })
    } catch (error) {
      next(error)
    }
  })

  // --------------------------------------------------
  // POST /api/admin/loans
  //
  // Body (JSON):
  //   userId     → ID anggota yang meminjam (wajib)
  //   bookId     → ID buku yang dipinjam (wajib)
  //   borrowedAt → tanggal pinjam "YYYY-MM-DD" (opsional, default hari ini)
  //   dueAt      → tanggal jatuh tempo (opsional, default borrowedAt + 14 hari)
  //
  // BUSINESS LOGIC:
  //   - Cek user ada
  //   - Cek buku ada
  //   - Cek stok tersedia (stok - peminjaman aktif > 0)
  //   - Semua dilakukan dalam TRANSAKSI (kalau gagal, semua dibatalkan)
  // --------------------------------------------------
  router.post("/loans", requireAdmin, async (request, response, next) => {
    const connection = await pool.getConnection()
    try {
      const { userId, bookId, borrowedAt, dueAt } = request.body || {}

      // Validasi input
      const userIdNum = Number(userId)
      const bookIdNum = Number(bookId)
      if (!userIdNum || userIdNum <= 0) {
        connection.release()
        return response.status(400).json({ message: "ID anggota wajib diisi." })
      }
      if (!bookIdNum || bookIdNum <= 0) {
        connection.release()
        return response.status(400).json({ message: "ID buku wajib diisi." })
      }

      const borrowDate = borrowedAt || todayString()
      const dueDate = dueAt || addDays(borrowDate, LOAN_DURATION_DAYS)

      // Validasi format tanggal
      if (!/^\d{4}-\d{2}-\d{2}$/.test(borrowDate) || !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
        connection.release()
        return response.status(400).json({ message: "Format tanggal harus YYYY-MM-DD." })
      }
      if (dueDate <= borrowDate) {
        connection.release()
        return response.status(400).json({ message: "Tanggal jatuh tempo harus setelah tanggal pinjam." })
      }

      // --- MULAI TRANSAKSI ---
      await connection.beginTransaction()

      // 1. Cek user ada
      const [users] = await connection.execute(
        "SELECT id, full_name FROM users WHERE id = ? LIMIT 1",
        [userIdNum],
      )
      if (users.length === 0) {
        await connection.rollback()
        connection.release()
        return response.status(404).json({ message: "Anggota tidak ditemukan." })
      }

      // 2. Cek buku ada dan hitung ketersediaan
      const [books] = await connection.execute(
        `SELECT b.id, b.title, b.stock,
                COUNT(l.id) AS active_loans
         FROM books b
         LEFT JOIN loans l ON l.book_id = b.id AND l.status IN ${HOLDING_STATUSES_SQL}
         WHERE b.id = ?
         GROUP BY b.id`,
        [bookIdNum],
      )
      if (books.length === 0) {
        await connection.rollback()
        connection.release()
        return response.status(404).json({ message: "Buku tidak ditemukan." })
      }

      const book = books[0]
      const available = book.stock - Number(book.active_loans)
      if (available <= 0) {
        await connection.rollback()
        connection.release()
        return response.status(409).json({
          message: `Stok buku "${book.title}" habis. Semua eksemplar sedang dipinjam.`,
        })
      }

      // 3. Buat record peminjaman
      const adminId = request.admin.id
      const [result] = await connection.execute(
        `INSERT INTO loans (user_id, book_id, admin_id, status, borrowed_at, due_at)
         VALUES (?, ?, ?, 'dipinjam', ?, ?)`,
        [userIdNum, bookIdNum, adminId, borrowDate, dueDate],
      )

      await connection.commit()
      connection.release()

      response.status(201).json({
        message: `Peminjaman berhasil. Buku "${book.title}" dipinjam oleh ${users[0].full_name}.`,
        loan: {
          id: Number(result.insertId),
          userId: userIdNum,
          bookId: bookIdNum,
          adminId,
          status: "dipinjam",
          borrowedAt: borrowDate,
          dueAt: dueDate,
          borrower: users[0].full_name,
          bookTitle: book.title,
        },
      })
    } catch (error) {
      await connection.rollback().catch(() => {})
      connection.release()
      next(error)
    }
  })

  // --------------------------------------------------
  // PUT /api/admin/loans/:id/return
  //
  // Body (JSON, semua opsional):
  //   returnedAt → tanggal pengembalian "YYYY-MM-DD" (default hari ini)
  //
  // BUSINESS LOGIC:
  //   1. Cek peminjaman ada dan statusnya masih "dipinjam"
  //   2. Ubah status jadi "dikembalikan", set returned_at
  //   3. Hitung keterlambatan: returned_at - due_at
  //   4. Kalau terlambat → buat record denda otomatis
  //      Denda = hari_terlambat × Rp 1.000
  //   5. Semua dalam TRANSAKSI
  // --------------------------------------------------
  router.put("/loans/:id/return", requireAdmin, async (request, response, next) => {
    const connection = await pool.getConnection()
    try {
      const loanId = Number(request.params.id)
      if (!loanId || loanId <= 0) {
        connection.release()
        return response.status(400).json({ message: "ID peminjaman tidak valid." })
      }

      const returnDate = request.body?.returnedAt || todayString()
      if (!/^\d{4}-\d{2}-\d{2}$/.test(returnDate)) {
        connection.release()
        return response.status(400).json({ message: "Format tanggal harus YYYY-MM-DD." })
      }

      await connection.beginTransaction()

      // 1. Cek peminjaman
      const [loans] = await connection.execute(
        `SELECT l.id, l.status, l.due_at, l.book_id,
                b.title AS book_title,
                u.full_name AS borrower
         FROM loans l
         JOIN books b ON b.id = l.book_id
         JOIN users u ON u.id = l.user_id
         WHERE l.id = ? LIMIT 1`,
        [loanId],
      )
      if (loans.length === 0) {
        await connection.rollback()
        connection.release()
        return response.status(404).json({ message: "Peminjaman tidak ditemukan." })
      }

      const loan = loans[0]
      if (loan.status === "dikembalikan") {
        await connection.rollback()
        connection.release()
        return response.status(409).json({ message: "Buku ini sudah dikembalikan sebelumnya." })
      }
      if (loan.status !== "dipinjam") {
        await connection.rollback()
        connection.release()
        return response.status(409).json({
          message: "Buku ini belum diambil anggota, jadi belum bisa dikembalikan.",
        })
      }

      // 2. Update status peminjaman
      await connection.execute(
        "UPDATE loans SET status = 'dikembalikan', returned_at = ? WHERE id = ?",
        [returnDate, loanId],
      )

      // 3. Hitung keterlambatan & buat denda kalau perlu
      const dueAt = toDateString(loan.due_at)
      const daysLate = daysDiff(returnDate, dueAt)
      let fine = null

      if (daysLate > 0) {
        const fineAmount = daysLate * FINE_PER_DAY
        const [fineResult] = await connection.execute(
          `INSERT INTO fines (loan_id, amount, status)
           VALUES (?, ?, 'belum_bayar')`,
          [loanId, fineAmount],
        )
        fine = {
          id: Number(fineResult.insertId),
          amount: fineAmount,
          daysLate,
          status: "belum_bayar",
        }
      }

      await connection.commit()
      connection.release()

      const responseData = {
        message: fine
          ? `Buku "${loan.book_title}" dikembalikan. Terlambat ${daysLate} hari, denda Rp ${fine.amount.toLocaleString("id-ID")}.`
          : `Buku "${loan.book_title}" berhasil dikembalikan tepat waktu.`,
        loan: {
          id: loanId,
          status: "dikembalikan",
          returnedAt: returnDate,
          dueAt,
        },
      }
      if (fine) responseData.fine = fine

      response.json(responseData)
    } catch (error) {
      await connection.rollback().catch(() => {})
      connection.release()
      next(error)
    }
  })

  // --------------------------------------------------
  // PUT /api/admin/loans/:id/pickup
  //
  // Petugas mengonfirmasi bahwa anggota sudah datang dan
  // mengambil buku (kartu anggota + kode pengambilan dicek).
  // Status: menunggu_pengambilan → dipinjam,
  // jatuh tempo = hari ini + 14 hari.
  // --------------------------------------------------
  router.put("/loans/:id/pickup", requireAdmin, async (request, response, next) => {
    const connection = await pool.getConnection()
    try {
      const loanId = Number(request.params.id)
      if (!loanId || loanId <= 0) {
        connection.release()
        return response.status(400).json({ message: "ID permintaan tidak valid." })
      }

      await expireStalePickups(connection)
      await connection.beginTransaction()

      const [rows] = await connection.execute(
        `SELECT l.id, l.status, b.title AS book_title, u.full_name AS borrower
           FROM loans l
           JOIN books b ON b.id = l.book_id
           JOIN users u ON u.id = l.user_id
          WHERE l.id = ? LIMIT 1 FOR UPDATE`,
        [loanId],
      )
      const loan = rows[0]

      if (!loan) {
        await connection.rollback()
        connection.release()
        return response.status(404).json({ message: "Permintaan tidak ditemukan." })
      }
      if (loan.status !== "menunggu_pengambilan") {
        await connection.rollback()
        connection.release()
        return response.status(409).json({
          message:
            loan.status === "kedaluwarsa"
              ? "Permintaan ini sudah kedaluwarsa."
              : "Permintaan ini sudah diproses.",
        })
      }

      const borrowDate = todayString()
      const dueDate = addDays(borrowDate, LOAN_DURATION_DAYS)

      await connection.execute(
        `UPDATE loans
            SET status = 'dipinjam', borrowed_at = ?, due_at = ?,
                admin_id = ?, pickup_expires_at = NULL
          WHERE id = ?`,
        [borrowDate, dueDate, request.admin.id, loanId],
      )

      await connection.commit()
      connection.release()

      response.json({
        message: `Buku "${loan.book_title}" diserahkan kepada ${loan.borrower}. Jatuh tempo ${dueDate}.`,
        loan: { id: loanId, status: "dipinjam", borrowedAt: borrowDate, dueAt: dueDate },
      })
    } catch (error) {
      await connection.rollback().catch(() => {})
      connection.release()
      next(error)
    }
  })

  // --------------------------------------------------
  // GET /api/admin/users
  //
  // Endpoint pencarian anggota — dipakai admin saat
  // membuat peminjaman baru (memilih anggota).
  //
  // Query params:
  //   search → cari di nama, email, atau nomor kartu
  //   page, limit → pagination
  // --------------------------------------------------
  router.get("/users", requireAdmin, async (request, response, next) => {
    try {
      const page = Math.max(1, parseInt(request.query.page) || 1)
      const limit = Math.min(50, Math.max(1, parseInt(request.query.limit) || 10))
      const offset = (page - 1) * limit
      const search = typeof request.query.search === "string" ? request.query.search.trim() : ""

      const conditions = []
      const params = []

      if (search) {
        conditions.push("(u.full_name LIKE ? OR u.email LIKE ? OR u.library_card LIKE ?)")
        params.push(`%${search}%`, `%${search}%`, `%${search}%`)
      }

      const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : ""

      const [countRows] = await pool.query(
        `SELECT COUNT(*) AS total FROM users u ${where}`,
        params,
      )
      const total = Number(countRows[0].total)

      const [rows] = await pool.query(
        `SELECT u.id, u.full_name, u.email, u.library_card, u.phone, u.created_at,
                COUNT(l.id) AS active_loans
         FROM users u
         LEFT JOIN loans l ON l.user_id = u.id AND l.status = 'dipinjam'
         ${where}
         GROUP BY u.id
         ORDER BY u.full_name ASC
         LIMIT ${limit} OFFSET ${offset}`,
        params,
      )

      response.json({
        users: rows.map((u) => ({
          id: u.id,
          fullName: u.full_name,
          email: u.email,
          libraryCard: u.library_card || "",
          phone: u.phone || "",
          activeLoans: Number(u.active_loans),
          createdAt: toDateString(u.created_at),
        })),
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
      })
    } catch (error) {
      next(error)
    }
  })

  return router
}
