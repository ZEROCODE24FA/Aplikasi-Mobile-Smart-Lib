// =====================================================
// SmartLib UNS — CRUD Buku & Upload PDF E-Book (Admin)
//
// Endpoint:
//   GET    /api/admin/books          → list + search + filter + pagination
//   POST   /api/admin/books          → tambah buku baru
//   PUT    /api/admin/books/:id      → edit buku
//   PATCH  /api/admin/books/:id/stock → tambah/kurangi stok buku fisik
//   PUT    /api/admin/books/:id/pdf  → upload PDF untuk E-Book
//   DELETE /api/admin/books/:id/pdf  → hapus file PDF dari E-Book
//   DELETE /api/admin/books/:id      → hapus buku
//
// Semua endpoint dilindungi oleh middleware requireAdmin,
// artinya hanya admin yang sudah login yang bisa mengakses.
// =====================================================

import express from "express"
import { expireStalePickups, HOLDING_STATUSES_SQL } from "./pickups.js"

const VALID_FORMATS = ["Fisik", "E-Book", "Buku Elektronik"]
const MAX_PDF_BYTES = 15 * 1024 * 1024 // 15 MB

function normalizeFormat(format) {
  return format === "Buku Elektronik" ? "E-Book" : format
}

function validateBookInput(body) {
  const { title, author, genre, rating, format, coverClass, stock, synopsis } = body || {}
  const errors = []

  if (!title || typeof title !== "string" || title.trim().length === 0) {
    errors.push("Judul buku wajib diisi.")
  } else if (title.trim().length > 255) {
    errors.push("Judul buku maksimal 255 karakter.")
  }

  if (!author || typeof author !== "string" || author.trim().length === 0) {
    errors.push("Penulis wajib diisi.")
  } else if (author.trim().length > 160) {
    errors.push("Nama penulis maksimal 160 karakter.")
  }

  if (!genre || typeof genre !== "string" || genre.trim().length === 0) {
    errors.push("Genre wajib diisi.")
  } else if (genre.trim().length > 80) {
    errors.push("Genre maksimal 80 karakter.")
  }

  if (!VALID_FORMATS.includes(format)) {
    errors.push("Format harus Fisik atau E-Book (Buku Elektronik).")
  }

  const ratingNum = Number(rating)
  if (rating === undefined || rating === null || rating === "" || Number.isNaN(ratingNum) || ratingNum < 0 || ratingNum > 5) {
    errors.push("Rating harus antara 0 dan 5.")
  }

  const normalizedFormat = normalizeFormat(format)
  const stockNum = normalizedFormat === "Fisik" ? (stock !== undefined ? Number(stock) : 1) : 0
  if (!Number.isInteger(stockNum) || stockNum < 0) {
    errors.push("Stok harus angka bulat minimal 0.")
  }

  if (errors.length > 0) {
    return { errors }
  }

  return {
    errors: [],
    data: {
      title: title.trim(),
      author: author.trim(),
      genre: genre.trim(),
      rating: Math.round(ratingNum * 10) / 10,
      format: normalizedFormat,
      coverClass: typeof coverClass === "string" && coverClass.trim() ? coverClass.trim() : "cover-midnight",
      stock: stockNum,
      synopsis: typeof synopsis === "string" ? synopsis.trim() : "",
    },
  }
}

export function createBookRoutes({ pool, requireAdmin }) {
  const router = express.Router()

  const parseRawPdf = express.raw({
    type: "application/pdf",
    limit: MAX_PDF_BYTES,
  })

  // --------------------------------------------------
  // GET /api/admin/books
  //
  // Query params (semua opsional):
  //   search  → cari di judul atau penulis
  //   genre   → filter berdasarkan genre
  //   format  → filter berdasarkan format (Fisik, E-Book / Buku Elektronik)
  //   page    → halaman (default 1)
  //   limit   → jumlah per halaman (default 10, maks 50)
  // --------------------------------------------------
  router.get("/books", requireAdmin, async (request, response, next) => {
    try {
      await expireStalePickups(pool)

      const page = Math.max(1, parseInt(request.query.page) || 1)
      const limit = Math.min(50, Math.max(1, parseInt(request.query.limit) || 10))
      const offset = (page - 1) * limit

      const search = typeof request.query.search === "string" ? request.query.search.trim() : ""
      const genre = typeof request.query.genre === "string" ? request.query.genre.trim() : ""
      const format = typeof request.query.format === "string" ? request.query.format.trim() : ""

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
        if (format === "E-Book" || format === "Buku Elektronik") {
          conditions.push("b.format IN ('E-Book', 'Buku Elektronik')")
        } else {
          conditions.push("b.format = ?")
          params.push(format)
        }
      }

      const where = `WHERE ${conditions.join(" AND ")}`

      const [countRows] = await pool.query(
        `SELECT COUNT(*) AS total FROM books b ${where}`,
        params,
      )
      const total = Number(countRows[0].total)

      const [rows] = await pool.query(
        `SELECT b.id, b.title, b.author, b.genre, b.rating, b.format,
                b.cover_class, b.stock, b.synopsis,
                (b.pdf_data IS NOT NULL AND OCTET_LENGTH(b.pdf_data) > 0) AS has_pdf,
                COUNT(l.id) AS active_loans
         FROM books b
         LEFT JOIN loans l ON l.book_id = b.id AND l.status IN ${HOLDING_STATUSES_SQL}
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
          format: normalizeFormat(b.format),
          coverClass: b.cover_class,
          stock: b.stock,
          synopsis: b.synopsis || "",
          hasPdf: Boolean(b.has_pdf),
          activeLoans: Number(b.active_loans),
          available: Math.max(b.stock - Number(b.active_loans), 0),
        })),
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
      })
    } catch (error) {
      next(error)
    }
  })

  // --------------------------------------------------
  // POST /api/admin/books
  // --------------------------------------------------
  router.post("/books", requireAdmin, async (request, response, next) => {
    try {
      const { errors, data } = validateBookInput(request.body)
      if (errors.length > 0) {
        return response.status(400).json({ message: errors.join(" ") })
      }

      const [result] = await pool.execute(
        `INSERT INTO books (title, author, genre, rating, format, cover_class, stock, synopsis)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          data.title,
          data.author,
          data.genre,
          data.rating,
          data.format,
          data.coverClass,
          data.stock,
          data.synopsis,
        ],
      )

      response.status(201).json({
        message: "Buku berhasil ditambahkan.",
        book: {
          id: Number(result.insertId),
          ...data,
          hasPdf: false,
          activeLoans: 0,
          available: data.stock,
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
  // --------------------------------------------------
  router.put("/books/:id", requireAdmin, async (request, response, next) => {
    try {
      const bookId = Number(request.params.id)
      if (!Number.isSafeInteger(bookId) || bookId < 1) {
        return response.status(400).json({ message: "ID buku tidak valid." })
      }

      const { errors, data } = validateBookInput(request.body)
      if (errors.length > 0) {
        return response.status(400).json({ message: errors.join(" ") })
      }

      if (data.format === "Fisik") {
        await expireStalePickups(pool)
        const [holds] = await pool.execute(
          `SELECT COUNT(*) AS total FROM loans
            WHERE book_id = ? AND status IN ${HOLDING_STATUSES_SQL}`,
          [bookId],
        )
        if (data.stock < Number(holds[0].total)) {
          return response.status(409).json({
            message: `Stok tidak boleh kurang dari ${holds[0].total} eksemplar yang sedang dipinjam atau menunggu diambil.`,
          })
        }
      }

      const [result] = await pool.execute(
        `UPDATE books
         SET title = ?, author = ?, genre = ?, rating = ?, format = ?, cover_class = ?, stock = ?, synopsis = ?
         WHERE id = ?`,
        [
          data.title,
          data.author,
          data.genre,
          data.rating,
          data.format,
          data.coverClass,
          data.stock,
          data.synopsis,
          bookId,
        ],
      )

      if (result.affectedRows === 0) {
        return response.status(404).json({ message: "Buku tidak ditemukan." })
      }

      response.json({
        message: "Buku berhasil diperbarui.",
        book: { id: bookId, ...data },
      })
    } catch (error) {
      if (error.code === "ER_DUP_ENTRY") {
        return response.status(409).json({ message: "Buku dengan judul dan penulis yang sama sudah ada." })
      }
      next(error)
    }
  })

  // --------------------------------------------------
  // PUT /api/admin/books/:id/pdf
  //
  // Upload berkas PDF untuk E-Book (disimpan ke kolom pdf_data).
  // Mengirim body biner dengan header Content-Type: application/pdf.
  // --------------------------------------------------
  router.put(
    "/books/:id/pdf",
    requireAdmin,
    (request, response, next) => {
      parseRawPdf(request, response, (err) => {
        if (!err) return next()
        if (err.type === "entity.too.large") {
          return response.status(413).json({
            message: "Ukuran file PDF maksimal 15 MB.",
          })
        }
        return response.status(400).json({
          message: "Berkas PDF tidak valid.",
        })
      })
    },
    async (request, response, next) => {
      try {
        const bookId = Number(request.params.id)
        if (!Number.isSafeInteger(bookId) || bookId < 1) {
          return response.status(400).json({ message: "ID buku tidak valid." })
        }

        const pdfBuffer = request.body
        if (!Buffer.isBuffer(pdfBuffer) || pdfBuffer.length === 0) {
          return response.status(400).json({
            message: "Kirim file PDF dengan Content-Type: application/pdf.",
          })
        }

        // Validasi header magic bytes file PDF ("%PDF-")
        if (pdfBuffer.subarray(0, 5).toString("ascii") !== "%PDF-") {
          return response.status(400).json({
            message: "Isi file harus berformat PDF yang valid.",
          })
        }

        const [rows] = await pool.execute(
          "SELECT id, format FROM books WHERE id = ? LIMIT 1",
          [bookId],
        )
        const book = rows[0]

        if (!book) {
          return response.status(404).json({ message: "Buku tidak ditemukan." })
        }
        if (book.format !== "E-Book" && book.format !== "Buku Elektronik") {
          return response.status(400).json({
            message: "Upload PDF hanya tersedia untuk buku berformat E-Book.",
          })
        }

        await pool.execute("UPDATE books SET pdf_data = ? WHERE id = ?", [
          pdfBuffer,
          bookId,
        ])

        response.json({
          message: "PDF E-Book berhasil disimpan ke database.",
          bookId,
          hasPdf: true,
          sizeBytes: pdfBuffer.length,
        })
      } catch (error) {
        next(error)
      }
    },
  )

  // --------------------------------------------------
  // DELETE /api/admin/books/:id/pdf
  // Menghapus file PDF dari kolom pdf_data.
  // --------------------------------------------------
  router.delete("/books/:id/pdf", requireAdmin, async (request, response, next) => {
    try {
      const bookId = Number(request.params.id)
      if (!Number.isSafeInteger(bookId) || bookId < 1) {
        return response.status(400).json({ message: "ID buku tidak valid." })
      }

      const [result] = await pool.execute(
        "UPDATE books SET pdf_data = NULL WHERE id = ?",
        [bookId],
      )

      if (result.affectedRows === 0) {
        return response.status(404).json({ message: "Buku tidak ditemukan." })
      }

      response.json({
        message: "PDF E-Book berhasil dihapus.",
        bookId,
        hasPdf: false,
      })
    } catch (error) {
      next(error)
    }
  })

  // --------------------------------------------------
  // PATCH /api/admin/books/:id/stock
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
  // Buku tidak bisa dihapus jika masih dipinjam / menunggu diambil
  // atau masih memiliki riwayat peminjaman (Foreign Key RESTRICT).
  // --------------------------------------------------
  router.delete("/books/:id", requireAdmin, async (request, response, next) => {
    try {
      const bookId = Number(request.params.id)
      if (!Number.isSafeInteger(bookId) || bookId < 1) {
        return response.status(400).json({ message: "ID buku tidak valid." })
      }

      await expireStalePickups(pool)

      const [activeLoans] = await pool.execute(
        `SELECT COUNT(*) AS total FROM loans WHERE book_id = ? AND status IN ${HOLDING_STATUSES_SQL}`,
        [bookId],
      )
      if (Number(activeLoans[0].total) > 0) {
        return response.status(409).json({
          message: "Buku tidak bisa dihapus karena masih ada peminjaman atau permintaan pengambilan aktif.",
        })
      }

      const [result] = await pool.execute("DELETE FROM books WHERE id = ?", [bookId])

      if (result.affectedRows === 0) {
        return response.status(404).json({ message: "Buku tidak ditemukan." })
      }

      response.json({ message: "Buku berhasil dihapus." })
    } catch (error) {
      if (error.code === "ER_ROW_IS_REFERENCED_2" || error.errno === 1451) {
        return response.status(409).json({
          message: "Buku tidak bisa dihapus karena masih memiliki riwayat peminjaman.",
        })
      }
      next(error)
    }
  })

  return router
}
