// =====================================================
// SmartLib UNS — Denda (Admin)
//
// Endpoint:
//   GET /api/admin/fines         → list denda + search + filter + pagination
//   PUT /api/admin/fines/:id/pay → tandai denda sebagai lunas
//
// Denda dibuat OTOMATIS saat buku dikembalikan terlambat
// (lihat admin-loans.js, endpoint PUT /loans/:id/return).
// Admin hanya perlu melihat dan menandai lunas di sini.
// =====================================================

import express from "express"

// Helper: konversi DATE dari MySQL ke string "YYYY-MM-DD"
function toDateString(value) {
  if (!value) return null
  if (typeof value === "string") return value.slice(0, 10)
  if (value instanceof Date) return value.toISOString().slice(0, 10)
  return String(value)
}

export function createFineRoutes({ pool, requireAdmin }) {
  const router = express.Router()

  // --------------------------------------------------
  // GET /api/admin/fines
  //
  // Query params:
  //   search → cari di nama peminjam atau judul buku
  //   status → filter: "belum_bayar" atau "lunas"
  //   page, limit → pagination
  //
  // Menggunakan JOIN ke 3 tabel:
  //   fines → loans → users (siapa yang kena denda)
  //   fines → loans → books (buku apa)
  // --------------------------------------------------
  router.get("/fines", requireAdmin, async (request, response, next) => {
    try {
      const page = Math.max(1, parseInt(request.query.page) || 1)
      const limit = Math.min(50, Math.max(1, parseInt(request.query.limit) || 10))
      const offset = (page - 1) * limit
      const search = typeof request.query.search === "string" ? request.query.search.trim() : ""
      const status = typeof request.query.status === "string" ? request.query.status.trim() : ""

      const conditions = []
      const params = []

      if (search) {
        conditions.push("(u.full_name LIKE ? OR b.title LIKE ?)")
        params.push(`%${search}%`, `%${search}%`)
      }
      if (status === "belum_bayar" || status === "lunas") {
        conditions.push("f.status = ?")
        params.push(status)
      }

      const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : ""

      // Hitung total
      const [countRows] = await pool.query(
        `SELECT COUNT(*) AS total
         FROM fines f
         JOIN loans l ON l.id = f.loan_id
         JOIN users u ON u.id = l.user_id
         JOIN books b ON b.id = l.book_id
         ${where}`,
        params,
      )
      const total = Number(countRows[0].total)

      // Ambil data denda (JOIN 3 tabel)
      const [rows] = await pool.query(
        `SELECT f.id, f.loan_id, f.amount, f.status, f.paid_at, f.created_at,
                l.due_at, l.returned_at,
                u.full_name   AS borrower,
                u.library_card AS library_card,
                u.email       AS email,
                b.title       AS book_title
         FROM fines f
         JOIN loans l ON l.id = f.loan_id
         JOIN users u ON u.id = l.user_id
         JOIN books b ON b.id = l.book_id
         ${where}
         ORDER BY
           CASE f.status WHEN 'belum_bayar' THEN 0 ELSE 1 END,
           f.created_at DESC
         LIMIT ${limit} OFFSET ${offset}`,
        params,
      )

      response.json({
        fines: rows.map((r) => {
          const dueAt = toDateString(r.due_at)
          const returnedAt = toDateString(r.returned_at)
          // Hitung hari keterlambatan dari data tanggal
          let daysLate = 0
          if (dueAt && returnedAt) {
            const due = new Date(dueAt + "T00:00:00")
            const ret = new Date(returnedAt + "T00:00:00")
            daysLate = Math.max(0, Math.round((ret - due) / 86400000))
          }

          return {
            id: r.id,
            loanId: r.loan_id,
            amount: r.amount,
            status: r.status,
            paidAt: toDateString(r.paid_at),
            createdAt: toDateString(r.created_at),
            borrower: r.borrower,
            libraryCard: r.library_card || "",
            email: r.email,
            bookTitle: r.book_title,
            dueAt,
            returnedAt,
            daysLate,
          }
        }),
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
      })
    } catch (error) {
      next(error)
    }
  })

  // --------------------------------------------------
  // PUT /api/admin/fines/:id/pay
  //
  // Tandai denda sebagai lunas. Set paid_at ke hari ini.
  // --------------------------------------------------
  router.put("/fines/:id/pay", requireAdmin, async (request, response, next) => {
    try {
      const fineId = Number(request.params.id)
      if (!fineId || fineId <= 0) {
        return response.status(400).json({ message: "ID denda tidak valid." })
      }

      // Cek denda ada dan belum lunas
      const [fines] = await pool.execute(
        "SELECT id, status FROM fines WHERE id = ? LIMIT 1",
        [fineId],
      )
      if (fines.length === 0) {
        return response.status(404).json({ message: "Denda tidak ditemukan." })
      }
      if (fines[0].status === "lunas") {
        return response.status(409).json({ message: "Denda ini sudah lunas." })
      }

      // Update status
      const today = new Date().toISOString().slice(0, 10)
      await pool.execute(
        "UPDATE fines SET status = 'lunas', paid_at = ? WHERE id = ?",
        [today, fineId],
      )

      response.json({ message: "Denda berhasil ditandai lunas.", paidAt: today })
    } catch (error) {
      next(error)
    }
  })

  return router
}
