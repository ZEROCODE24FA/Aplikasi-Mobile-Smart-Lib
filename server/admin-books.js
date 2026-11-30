// =====================================================
// SmartLib UNS — CRUD Buku (Admin)
//
// Endpoint:
//   GET    /api/admin/books      → list + search + filter + pagination
//   POST   /api/admin/books      → tambah buku baru
//   PUT    /api/admin/books/:id  → edit buku
//   DELETE /api/admin/books/:id  → hapus buku
//
// Semua endpoint dilindungi oleh middleware requireAdmin,
// artinya hanya admin yang sudah login yang bisa mengakses.
// =====================================================

import express from "express"
import { expireStalePickups, HOLDING_STATUSES_SQL } from "./pickups.js"

export function createBookRoutes({ pool, requireAdmin }) {
  const router = express.Router()

  // --------------------------------------------------
  // GET /api/admin/books
  //
  // Query params (semua opsional):
  //   search  → cari di judul atau penulis
  //   genre   → filter berdasarkan genre
  //   format  → filter berdasarkan format (Fisik, Buku Elektronik)
  //   page    → halaman (default 1)
  //   limit   → jumlah per halaman (default 10, maks 50)
  //
  // Response mengandung JOIN ke tabel loans untuk menghitung
  // berapa eksemplar yang sedang dipinjam (active_loans).
  // --------------------------------------------------
  router.get("/books", requireAdmin, async (request, response, next) => {
    try {
      // Pagination — pastikan nilainya angka positif
      const page = Math.max(1, parseInt(request.query.page) || 1)
      const limit = Math.min(50, Math.max(1, parseInt(request.query.limit) || 10))
      const offset = (page - 1) * limit

      // Filter & search
      const search = typeof request.query.search === "string" ? request.query.search.trim() : ""
      const genre = typeof request.query.genre === "string" ? request.query.genre.trim() : ""
      const format = typeof request.query.format === "string" ? request.query.format.trim() : ""

      // Bangun WHERE clause secara dinamis
      const conditions = ["b.format IN (?, ?, ?)"]
      const params = ["Fisik", "E-Book", "Buku Elektronik"]

      if (search) {
        conditions.push("(b.title LIKE ? OR b.author LIKE ?)")
        params.push(`%${search}%`, `%${search}%`)
      }
      if (genre) {
        conditions.push("b.genre = ?")
        params.push(genre)
      }
      if (format) {
        conditions.push("b.format = ?")
        params.push(format)
      }

      const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : ""

      // Hitung total buku (untuk pagination)
      const [countRows] = await pool.query(
        `SELECT COUNT(*) AS total FROM books b ${where}`,
        params,
      )
      const total = Number(countRows[0].total)

      // Ambil buku + hitung peminjaman aktif (LEFT JOIN ke loans)
      // LEFT JOIN artinya: tetap tampilkan buku meskipun tidak ada peminjaman.
      const [rows] = await pool.query(
        `SELECT b.id, b.title, b.author, b.genre, b.rating, b.format,
                b.cover_class, b.stock, b.synopsis,
                (b.pdf_data IS NOT NULL AND OCTET_LENGTH(b.pdf_data) > 0) AS has_pdf,
                COUNT(l.id) AS active_loans
         FROM books b
         LEFT JOIN loans l ON l.book_id = b.id AND l.status IN ('dipinjam', 'menunggu_pengambilan')
         ${where}
         GROUP BY b.id
         ORDER BY b.id DESC
         LIMIT ${limit} OFFSET ${offset}`,
        params,
      )

      response.json({
        books: rows.map((b) => ({
          id: b.id,
          title: b.title,
          author: b.author,
          genre: b.genre,
          rating: Number(b.rating),
          format: b.format === "Buku Elektronik" ? "E-Book" : b.format,
          coverClass: b.cover_class,
          stock: b.stock,
          synopsis: b.synopsis || "",
          hasPdf: Boolean(b.has_pdf),
          activeLoans: Number(b.active_loans),
          available: b.stock - Number(b.active_loans),
        })),
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
      })
    } catch (error) {
      next(error)
    }
  })

  // --------------------------------------------------
  // POST /api/admin/books
  //
  // Body (JSON):
  //   title     → judul buku (wajib)
  //   author    → penulis (wajib)
  //   genre     → genre (wajib)
  //   rating    → rating 0–5 (wajib)
  //   format    → "Fisik" / "Buku Elektronik" (wajib)
  //   coverClass → kelas CSS untuk cover (opsional, default "cover-midnight")
  //   stock     → jumlah eksemplar (opsional, default 1)
  // --------------------------------------------------
  router.post("/books", requireAdmin, async (request, response, next) => {
    try {
      const { title, author, genre, rating, format, coverClass, stock, synopsis } = request.body || {}

      // --- Validasi input ---
      const errors = []
      if (!title || typeof title !== "string" || title.trim().length === 0) {
        errors.push("Judul buku wajib diisi.")
      }
      if (!author || typeof author !== "string" || author.trim().length === 0) {
        errors.push("Penulis wajib diisi.")
      }
      if (!genre || typeof genre !== "string" || genre.trim().length === 0) {
        errors.push("Genre wajib diisi.")
      }

      const validFormats = ["Fisik", "E-Book", "Buku Elektronik"]
      if (!validFormats.includes(format)) {
        errors.push("Format harus Fisik atau E-Book (Buku Elektronik).")
      }

      // Normalisasi format "Buku Elektronik" -> "E-Book"
      const normalizedFormat = format === "Buku Elektronik" ? "E-Book" : format

      const ratingNum = Number(rating)
      if (isNaN(ratingNum) || ratingNum < 0 || ratingNum > 5) {
        errors.push("Rating harus antara 0 dan 5.")
      }

      const stockNum = stock !== undefined ? Number(stock) : 1
      if (!Number.isInteger(stockNum) || stockNum < 0) {
        errors.push("Stok harus angka bulat positif.")
      }

      if (errors.length > 0) {
        return response.status(400).json({ message: errors.join(" ") })
      }

      const cleanSynopsis = typeof synopsis === "string" ? synopsis.trim() : ""

      // --- Simpan ke database ---
      const [result] = await pool.execute(
        `INSERT INTO books (title, author, genre, rating, format, cover_class, stock, synopsis)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [title.trim(), author.trim(), genre.trim(), ratingNum, normalizedFormat, coverClass || "cover-midnight", stockNum, cleanSynopsis],
      )

      response.status(201).json({
        message: "Buku berhasil ditambahkan.",
        book: {
          id: Number(result.insertId),
          title: title.trim(),
          author: author.trim(),
          genre: genre.trim(),
          rating: ratingNum,
          format: normalizedFormat,
          coverClass: coverClass || "cover-midnight",
          stock: stockNum,
          synopsis: cleanSynopsis,
        },
      })
    } catch (error) {
      if (error.code === "ER_DUP_ENTRY") {
        return response.status(409).json({ message: "Buku dengan judul dan penulis yang sama sudah ada." })
      }
      next(error)
    }
  })

  // --------------------------------------------------
  // PUT /api/admin/books/:id
  //
  // Body sama seperti POST. Semua field wajib dikirim
  // (replace seluruh data buku).
  // --------------------------------------------------
  router.put("/books/:id", requireAdmin, async (request, response, next) => {
    try {
      const bookId = Number(request.params.id)
      if (!bookId || bookId <= 0) {
        return response.status(400).json({ message: "ID buku tidak valid." })
      }

      const { title, author, genre, rating, format, coverClass, stock, synopsis } = request.body || {}

      const errors = []
      if (!title || typeof title !== "string" || title.trim().length === 0) {
        errors.push("Judul buku wajib diisi.")
      }
      if (!author || typeof author !== "string" || author.trim().length === 0) {
        errors.push("Penulis wajib diisi.")
      }
      if (!genre || typeof genre !== "string" || genre.trim().length === 0) {
        errors.push("Genre wajib diisi.")
      }
      const validFormats = ["Fisik", "E-Book", "Buku Elektronik"]
      if (!validFormats.includes(format)) {
        errors.push("Format harus Fisik atau E-Book (Buku Elektronik).")
      }
      const normalizedFormat = format === "Buku Elektronik" ? "E-Book" : format

      const ratingNum = Number(rating)
      if (isNaN(ratingNum) || ratingNum < 0 || ratingNum > 5) {
        errors.push("Rating harus antara 0 dan 5.")
      }
      const stockNum = stock !== undefined ? Number(stock) : 1
      if (!Number.isInteger(stockNum) || stockNum < 0) {
        errors.push("Stok harus angka bulat positif.")
      }
      if (errors.length > 0) {
        return response.status(400).json({ message: errors.join(" ") })
      }

      const cleanSynopsis = typeof synopsis === "string" ? synopsis.trim() : ""

      if (normalizedFormat === "Fisik") {
        await expireStalePickups(pool)
        const [holds] = await pool.execute(
          `SELECT COUNT(*) AS total FROM loans
            WHERE book_id = ? AND status IN ${HOLDING_STATUSES_SQL}`,
          [bookId],
        )
        if (stockNum < Number(holds[0].total)) {
          return response.status(409).json({
            message: `Stok tidak boleh kurang dari ${holds[0].total} eksemplar yang sedang dipinjam atau menunggu diambil.`,
          })
        }
      }

      const [result] = await pool.execute(
        `UPDATE books
         SET title = ?, author = ?, genre = ?, rating = ?, format = ?, cover_class = ?, stock = ?, synopsis = ?
         WHERE id = ?`,
        [title.trim(), author.trim(), genre.trim(), ratingNum, normalizedFormat, coverClass || "cover-midnight", stockNum, cleanSynopsis, bookId],
      )

      if (result.affectedRows === 0) {
        return response.status(404).json({ message: "Buku tidak ditemukan." })
      }

      response.json({
        message: "Buku berhasil diperbarui.",
        book: {
          id: bookId,
          title: title.trim(),
          author: author.trim(),
          genre: genre.trim(),
          rating: ratingNum,
          format: normalizedFormat,
          coverClass: coverClass || "cover-midnight",
          stock: stockNum,
          synopsis: cleanSynopsis,
        },
      })
    } catch (error) {
      if (error.code === "ER_DUP_ENTRY") {
        return response.status(409).json({ message: "Buku dengan judul dan penulis yang sama sudah ada." })
      }
      next(error)
    }
  })

  // --------------------------------------------------
  // PATCH /api/admin/books/:id/stock
  //
  // Tambah / kurangi stok buku fisik.
  // Body: { delta: 1 } atau { delta: -1 } (bilangan bulat, bukan 0)
  //
  //  - Hanya buku Fisik.
  //  - Stok baru tidak boleh < 0 dan tidak boleh < jumlah eksemplar
  //    yang sedang dipinjam / menunggu diambil.
  //  - Transaksi + lock baris buku, jadi aman dari klik ganda
  //    dan dari permintaan anggota yang masuk bersamaan.
  //  - Panel anggota membaca stok dari tabel yang sama
  //    (GET /api/books), jadi perubahan langsung terlihat di sana.
  // --------------------------------------------------
  router.patch("/books/:id/stock", requireAdmin, async (request, response, next) => {
    const bookId = Number(request.params.id)
    const delta = Number(request.body?.delta)

    if (!Number.isSafeInteger(bookId) || bookId < 1) {
      return response.status(400).json({ message: "ID buku tidak valid." })
    }
    if (!Number.isInteger(delta) || delta === 0 || Math.abs(delta) > 1000) {
      return response.status(400).json({
        message: "Perubahan stok harus bilangan bulat, bukan 0, maksimal 1000.",
      })
    }

    const connection = await pool.getConnection()
    try {
      await expireStalePickups(connection)
      await connection.beginTransaction()

      const [books] = await connection.execute(
        "SELECT id, title, format, stock FROM books WHERE id = ? LIMIT 1 FOR UPDATE",
        [bookId],
      )
      const book = books[0]

      if (!book) {
        await connection.rollback()
        return response.status(404).json({ message: "Buku tidak ditemukan." })
      }
      if (book.format !== "Fisik") {
        await connection.rollback()
        return response.status(400).json({ message: "E-Book tidak punya stok." })
      }

      const [holds] = await connection.execute(
        `SELECT COUNT(*) AS total FROM loans
          WHERE book_id = ? AND status IN ${HOLDING_STATUSES_SQL}`,
        [bookId],
      )
      const activeLoans = Number(holds[0].total)
      const nextStock = Number(book.stock) + delta

      if (nextStock < 0) {
        await connection.rollback()
        return response.status(409).json({ message: "Stok tidak boleh kurang dari 0." })
      }
      if (nextStock < activeLoans) {
        await connection.rollback()
        return response.status(409).json({
          message: `Stok tidak boleh kurang dari ${activeLoans} eksemplar yang sedang dipinjam atau menunggu diambil.`,
        })
      }

      await connection.execute("UPDATE books SET stock = ? WHERE id = ?", [nextStock, bookId])
      await connection.commit()

      response.json({
        message: "Stok diperbarui.",
        book: {
          id: bookId,
          stock: nextStock,
          activeLoans,
          available: nextStock - activeLoans,
        },
      })
    } catch (error) {
      await connection.rollback().catch(() => {})
      next(error)
    } finally {
      connection.release()
    }
  })

  // --------------------------------------------------
  // DELETE /api/admin/books/:id
  //
  // Buku TIDAK BISA dihapus kalau masih ada peminjaman
  // aktif (status = 'dipinjam'). Ini berkat Foreign Key
  // dan pengecekan manual di bawah.
  // --------------------------------------------------
  router.delete("/books/:id", requireAdmin, async (request, response, next) => {
    try {
      const bookId = Number(request.params.id)
      if (!bookId || bookId <= 0) {
        return response.status(400).json({ message: "ID buku tidak valid." })
      }

      // Cek apakah masih ada peminjaman aktif
      const [activeLoans] = await pool.execute(
        "SELECT COUNT(*) AS total FROM loans WHERE book_id = ? AND status IN ('dipinjam', 'menunggu_pengambilan')",
        [bookId],
      )
      if (Number(activeLoans[0].total) > 0) {
        return response.status(409).json({
          message: "Buku tidak bisa dihapus karena masih ada peminjaman aktif.",
        })
      }

      const [result] = await pool.execute("DELETE FROM books WHERE id = ?", [bookId])

      if (result.affectedRows === 0) {
        return response.status(404).json({ message: "Buku tidak ditemukan." })
      }

      response.json({ message: "Buku berhasil dihapus." })
    } catch (error) {
      next(error)
    }
  })

  return router
}
