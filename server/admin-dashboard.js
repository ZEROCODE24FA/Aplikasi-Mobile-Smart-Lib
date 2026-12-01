// =====================================================
// SmartLib UNS — Dashboard Stats (Admin)
//
// Endpoint:
//   GET /api/admin/dashboard → ringkasan statistik perpustakaan
//
// Semua angka dihitung langsung dari database menggunakan
// query COUNT dan SUM — bukan disimpan di tabel terpisah.
// =====================================================

import express from "express"
import { todayString, toDateString } from "./date-utils.js"
import { expireStalePickups } from "./pickups.js"

export function createDashboardRoutes({ pool, requireAdmin }) {
  const router = express.Router()

  // --------------------------------------------------
  // GET /api/admin/dashboard
  //
  // Response:
  //   totalBooks        → jumlah judul buku di katalog
  //   totalUsers        → jumlah anggota terdaftar
  //   activeLoans       → peminjaman yang masih aktif (belum dikembalikan)
  //   pendingPickups    → permintaan pengambilan buku fisik yang menunggu
  //   overdueLoans      → peminjaman aktif yang sudah lewat jatuh tempo
  //   unpaidFines       → jumlah denda yang belum dibayar
  //   totalUnpaidAmount → total rupiah denda yang belum dibayar
  //   recentLoans       → 5 peminjaman terakhir (JOIN users & books)
  //
  // Semua query dijalankan paralel (Promise.all) supaya cepat.
  // --------------------------------------------------
  router.get("/dashboard", requireAdmin, async (request, response, next) => {
    try {
      const today = todayString()
      await expireStalePickups(pool)

      // Jalankan semua query sekaligus (paralel)
      const [
        [bookCount],
        [userCount],
        [activeLoanCount],
        [pendingPickupCount],
        [overdueLoanCount],
        [fineStats],
        recentLoansResult,
      ] = await Promise.all([
        // 1. Total judul buku
        pool.query("SELECT COUNT(*) AS total FROM books"),

        // 2. Total anggota
        pool.query("SELECT COUNT(*) AS total FROM users"),

        // 3. Peminjaman aktif
        pool.query("SELECT COUNT(*) AS total FROM loans WHERE status = 'dipinjam'"),

        // 4. Permintaan pengambilan menunggu diproses
        pool.query("SELECT COUNT(*) AS total FROM loans WHERE status = 'menunggu_pengambilan'"),

        // 5. Peminjaman terlambat (aktif + lewat due_at)
        pool.query(
          "SELECT COUNT(*) AS total FROM loans WHERE status = 'dipinjam' AND due_at < ?",
          [today],
        ),

        // 6. Statistik denda belum bayar (COUNT + SUM)
        pool.query(
          `SELECT COUNT(*) AS total,
                  COALESCE(SUM(amount), 0) AS total_amount
           FROM fines
           WHERE status = 'belum_bayar'`,
        ),

        // 7. 5 peminjaman terakhir (JOIN users & books)
        pool.query(
          `SELECT l.id, l.status, l.borrowed_at, l.due_at, l.returned_at,
                  u.full_name AS borrower,
                  b.title     AS book_title
           FROM loans l
           JOIN users u ON u.id = l.user_id
           JOIN books b ON b.id = l.book_id
           WHERE l.status IN ('dipinjam', 'dikembalikan')
           ORDER BY l.id DESC
           LIMIT 5`,
        ),
      ])

      const recentLoans = recentLoansResult[0].map((r) => ({
        id: r.id,
        borrower: r.borrower,
        bookTitle: r.book_title,
        status: r.status,
        borrowedAt: toDateString(r.borrowed_at),
        dueAt: toDateString(r.due_at),
        returnedAt: toDateString(r.returned_at),
      }))

      response.json({
        totalBooks: Number(bookCount[0].total),
        totalUsers: Number(userCount[0].total),
        activeLoans: Number(activeLoanCount[0].total),
        pendingPickups: Number(pendingPickupCount[0].total),
        overdueLoans: Number(overdueLoanCount[0].total),
        unpaidFines: Number(fineStats[0].total),
        totalUnpaidAmount: Number(fineStats[0].total_amount),
        recentLoans,
      })
    } catch (error) {
      next(error)
    }
  })

  return router
}
