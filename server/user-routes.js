
// =====================================================
// SmartLib UNS — Endpoint Sisi Anggota/User
//
// Endpoint:
//   GET    /api/user/me
//   GET    /api/user/loans
//   GET    /api/user/saved-books
//   POST   /api/user/saved-books
//   DELETE /api/user/saved-books/:bookId
//
// Seluruh endpoint dilindungi middleware requireUser.
// =====================================================

import express from "express"
import jwt from "jsonwebtoken"

// Helper: konversi DATE MySQL menjadi string YYYY-MM-DD
function toDateString(value) {
  if (!value) return null

  if (typeof value === "string") {
    return value.slice(0, 10)
  }

  if (value instanceof Date) {
    return value.toISOString().slice(0, 10)
  }

  return String(value)
}

export function createUserRoutes({ pool, jwtSecret, userAudience }) {
  const router = express.Router()

  // ===================================================
  // AUTHENTICATION MIDDLEWARE
  // Memastikan hanya anggota dengan token valid
  // yang dapat mengakses endpoint User.
  // ===================================================

  async function requireUser(request, response, next) {
    try {
      const header = request.headers.authorization || ""

      const token = header.startsWith("Bearer ")
        ? header.slice(7).trim()
        : ""

      if (!token) {
        return response.status(401).json({
          message: "Silakan login terlebih dahulu.",
        })
      }

      let payload

      try {
        payload = jwt.verify(token, jwtSecret, {
          algorithms: ["HS256"],
          audience: userAudience,
        })
      } catch {
        return response.status(401).json({
          message: "Sesi login tidak valid atau sudah berakhir.",
        })
      }

      // Pastikan token benar-benar milik anggota.
      if (payload.role !== "user") {
        return response.status(403).json({
          message:
            "Endpoint ini khusus untuk akun anggota perpustakaan.",
        })
      }

      // Mengambil data anggota berdasarkan ID dalam JWT.
      const [rows] = await pool.execute(
        `SELECT
           id,
           full_name,
           email,
           library_card,
           phone,
           created_at
         FROM users
         WHERE id = ?
         LIMIT 1`,
        [payload.sub],
      )

      if (!rows[0]) {
        return response.status(401).json({
          message: "Akun pengguna tidak ditemukan.",
        })
      }

      request.user = rows[0]

      next()
    } catch (error) {
      next(error)
    }
  }

  // ===================================================
  // GET /api/user/me
  // Mengambil profil anggota yang sedang login.
  // ===================================================

  router.get("/me", requireUser, async (request, response, next) => {
    try {
      const user = request.user

      const [stats] = await pool.execute(
        `SELECT
           COUNT(CASE WHEN status = 'dipinjam' THEN 1 END)
             AS active_loans,
           COUNT(CASE WHEN status = 'dikembalikan' THEN 1 END)
             AS returned_loans
         FROM loans
         WHERE user_id = ?`,
        [user.id],
      )

      response.json({
        user: {
          id: user.id,
          fullName: user.full_name,
          email: user.email,
          libraryCard: user.library_card || "",
          phone: user.phone || "",
          memberSince: toDateString(user.created_at),
          stats: {
            activeLoans: Number(stats[0]?.active_loans || 0),
            returnedLoans: Number(stats[0]?.returned_loans || 0),
          },
        },
      })
    } catch (error) {
      next(error)
    }
  })

  // ===================================================
  // GET /api/user/loans
  // Mengambil riwayat peminjaman anggota.
  // Menggunakan JOIN ke tabel books dan fines.
  // ===================================================

  router.get("/loans", requireUser, async (request, response, next) => {
    try {
      const userId = request.user.id
      const today = new Date().toISOString().slice(0, 10)

      const [rows] = await pool.query(
        `SELECT
           l.id,
           l.status,
           l.borrowed_at,
           l.due_at,
           l.returned_at,
           b.id AS book_id,
           b.title,
           b.author,
           b.genre,
           b.format,
           b.cover_class,
           f.id AS fine_id,
           f.amount AS fine_amount,
           f.status AS fine_status
         FROM loans l
         JOIN books b ON b.id = l.book_id
         LEFT JOIN fines f ON f.loan_id = l.id
         WHERE l.user_id = ?
         ORDER BY
           CASE l.status
             WHEN 'dipinjam' THEN 0
             ELSE 1
           END,
           l.due_at ASC`,
        [userId],
      )

      const loans = rows.map((r) => {
        const dueAt = toDateString(r.due_at)
        const borrowedAt = toDateString(r.borrowed_at)
        const returnedAt = toDateString(r.returned_at)

        let dueLabel = ""
        let isOverdue = false

        if (r.status === "dipinjam" && dueAt) {
          const diffDays = Math.round(
            (new Date(dueAt + "T00:00:00") -
              new Date(today + "T00:00:00")) /
              86400000,
          )

          if (diffDays < 0) {
            dueLabel = `Terlambat ${Math.abs(diffDays)} hari`
            isOverdue = true
          } else if (diffDays === 0) {
            dueLabel = "Jatuh tempo hari ini"
          } else if (diffDays === 1) {
            dueLabel = "Jatuh tempo besok"
          } else {
            dueLabel = `${diffDays} hari lagi`
          }
        }

        return {
          id: r.id,
          status: r.status,
          borrowedAt,
          dueAt,
          returnedAt,
          dueLabel,
          isOverdue,
          book: {
            id: r.book_id,
            title: r.title,
            author: r.author,
            genre: r.genre,
            type: r.format,
            className: r.cover_class,
          },
          fine: r.fine_id
            ? {
                id: r.fine_id,
                amount: r.fine_amount,
                status: r.fine_status,
              }
            : null,
        }
      })

      response.json({ loans })
    } catch (error) {
      next(error)
    }
  })

  // ===================================================
  // GET /api/user/saved-books
  // Mengambil seluruh buku yang disimpan anggota.
  // ===================================================

  router.get(
    "/saved-books",
    requireUser,
    async (request, response, next) => {
      try {
        const [rows] = await pool.execute(
          `SELECT
             b.id,
             b.title,
             b.author,
             b.genre,
             b.rating,
             b.format,
             b.cover_class,
             b.synopsis,
             (
               b.pdf_data IS NOT NULL
               AND OCTET_LENGTH(b.pdf_data) > 0
             ) AS has_pdf
           FROM saved_books sb
           JOIN books b ON b.id = sb.book_id
           WHERE sb.user_id = ?
           ORDER BY sb.created_at DESC`,
          [request.user.id],
        )

        const books = rows.map((book) => ({
          id: Number(book.id),
          title: book.title,
          author: book.author,
          genre: book.genre,
          rating: Number(book.rating).toFixed(1),
          type: book.format,
          className: book.cover_class,
          synopsis: book.synopsis || "",
          hasPdf: Boolean(book.has_pdf),
        }))

        response.json({ books })
      } catch (error) {
        next(error)
      }
    },
  )

  // ===================================================
  // POST /api/user/saved-books
  // Menambahkan buku ke rak pribadi anggota.
  // ===================================================

  router.post(
    "/saved-books",
    requireUser,
    async (request, response, next) => {
      const bookId = Number(request.body?.bookId)

      if (!Number.isSafeInteger(bookId) || bookId < 1) {
        return response.status(400).json({
          message: "ID buku tidak valid.",
        })
      }

      try {
        // Pastikan buku tersedia.
        const [books] = await pool.execute(
          "SELECT id FROM books WHERE id = ? LIMIT 1",
          [bookId],
        )

        if (!books[0]) {
          return response.status(404).json({
            message: "Buku tidak ditemukan.",
          })
        }

        // INSERT IGNORE mencegah duplikasi buku
        // karena primary key tabel saved_books
        // terdiri dari user_id dan book_id.
        const [result] = await pool.execute(
          `INSERT IGNORE INTO saved_books
             (user_id, book_id)
           VALUES (?, ?)`,
          [request.user.id, bookId],
        )

        if (result.affectedRows > 0) {
          return response.status(201).json({
            saved: true,
            message: "Buku berhasil disimpan ke rak.",
          })
        }

        response.status(200).json({
          saved: true,
          message: "Buku sudah tersimpan di rak.",
        })
      } catch (error) {
        next(error)
      }
    },
  )

  // ===================================================
  // DELETE /api/user/saved-books/:bookId
  // Menghapus buku dari rak pribadi anggota.
  // ===================================================

  router.delete(
    "/saved-books/:bookId",
    requireUser,
    async (request, response, next) => {
      const bookId = Number(request.params.bookId)

      if (!Number.isSafeInteger(bookId) || bookId < 1) {
        return response.status(400).json({
          message: "ID buku tidak valid.",
        })
      }

      try {
        await pool.execute(
          `DELETE FROM saved_books
           WHERE user_id = ?
             AND book_id = ?`,
          [request.user.id, bookId],
        )

        response.json({
          saved: false,
          message: "Buku telah dihapus dari rak.",
        })
      } catch (error) {
        next(error)
      }
    },
  )

  return router
}