import "dotenv/config"
import express from "express"
import { rateLimit } from "express-rate-limit"
import helmet from "helmet"
import jwt from "jsonwebtoken"
import mysql from "mysql2/promise"
import { createAdminAuth } from "./admin-routes.js"
import { createBookRoutes } from "./admin-books.js"
import { createLoanRoutes } from "./admin-loans.js"
import { createFineRoutes } from "./admin-fines.js"
import { createDashboardRoutes } from "./admin-dashboard.js"
import { createUserRoutes } from "./user-routes.js"
import { expireStalePickups, HOLDING_STATUSES_SQL } from "./pickups.js"
import { getDbConfig } from "./db-config.js"
import { hashPassword, validatePassword, verifyPassword } from "./password-security.js"

const app = express()
const port = Number(process.env.PORT || 3001)
const jwtSecret = process.env.JWT_SECRET

// Konfigurasi token khusus User
const USER_AUDIENCE = "smartlib-user"
const USER_TOKEN_TTL = "2h"

if (!jwtSecret || jwtSecret.length < 32 || jwtSecret.startsWith("replace-")) {
  throw new Error(
    "Set JWT_SECRET to a random secret of at least 32 characters in .env.",
  )
}

const pool = mysql.createPool(getDbConfig())

// Di Vercel, request melewati proxy. Tanpa ini rate limit membaca IP yang salah.
if (process.env.VERCEL) app.set("trust proxy", 1)

// Konsol testing online (/dev-console). Hanya aktif kalau DEV_CONSOLE_ENABLED=true
// DAN kata sandinya cukup panjang; selain itu rutenya tidak ada sama sekali.
// Dipasang SEBELUM helmet karena halaman konsol memakai skrip/gaya inline.
if (process.env.DEV_CONSOLE_ENABLED === "true") {
  const consolePassword = process.env.DEV_CONSOLE_PASSWORD || ""

  if (consolePassword.length < 12) {
    console.error(
      "DEV_CONSOLE_ENABLED=true tetapi DEV_CONSOLE_PASSWORD kurang dari 12 karakter: konsol testing TIDAK diaktifkan.",
    )
  } else {
    const { mountDevConsole } = await import("../dev-tools/console-online.js")
    mountDevConsole(app, { password: consolePassword, jwtSecret })
    console.warn("Konsol testing AKTIF di /dev-console. Matikan setelah selesai testing.")
  }
}

app.use(helmet())
app.use(express.json({ limit: "16kb" }))

app.get("/", (_request, response) => {
  response.json({
    name: "SmartLib UNS API",
    status: "online",
    message: "Server Back-End SmartLib berjalan dengan baik.",
    endpoints: {
      health: "/api/health",
      books: "/api/books",
      admin: "/api/admin",
    },
  })
})

app.get("/api/health", async (_request, response, next) => {
  try {
    await pool.query("SELECT 1")
    response.json({ status: "ok", database: "connected" })
  } catch (error) {
    next(error)
  }
})

app.get("/api/books", async (_request, response, next) => {
  try {
    // Permintaan pengambilan yang lewat batas dikembalikan ke stok.
    await expireStalePickups(pool)

    const [rows] = await pool.query(
      `SELECT b.id, b.title, b.author, b.genre, b.rating, b.format,
              b.cover_class, b.synopsis, b.stock,
              (b.pdf_data IS NOT NULL AND OCTET_LENGTH(b.pdf_data) > 0) AS has_pdf,
              COUNT(l.id) AS active_loans
         FROM books b
         LEFT JOIN loans l
           ON l.book_id = b.id AND l.status IN ${HOLDING_STATUSES_SQL}
        WHERE b.format IN ('Fisik', 'E-Book', 'Buku Elektronik')
        GROUP BY b.id
        ORDER BY b.id`,
    )

    const books = rows.map((book) => {
      const normalizedType =
        book.format === "Buku Elektronik" ? "E-Book" : book.format
      return {
        id: book.id,
        title: book.title,
        author: book.author,
        genre: book.genre,
        rating: Number(book.rating).toFixed(1),
        type: normalizedType,
        className: book.cover_class,
        synopsis: book.synopsis || "",
        hasPdf: Boolean(book.has_pdf),
        // Stok hanya berlaku untuk buku fisik; E-Book tidak punya stok.
        ...(normalizedType === "Fisik"
          ? {
              stock: Number(book.stock),
              activeLoans: Number(book.active_loans),
              available: Math.max(
                Number(book.stock) - Number(book.active_loans),
                0,
              ),
            }
          : {}),
        action:
          normalizedType === "Fisik"
            ? "Lihat detail"
            : "Baca E-Book",
      }
    })

    response.json({ books })
  } catch (error) {
    next(error)
  }
})

async function requireUser(request, response, next) {
  const header = request.headers.authorization || ""
  const token = header.startsWith("Bearer ") ? header.slice(7) : ""

  if (!token) {
    return response.status(401).json({ message: "Silakan masuk untuk membaca E-Book." })
  }

  try {
    const payload = jwt.verify(token, jwtSecret, {
      algorithms: ["HS256"],
      audience: USER_AUDIENCE,
    })

    if (payload.role !== "user") {
      return response.status(403).json({ message: "Akun tidak memiliki akses membaca E-Book." })
    }

    const [rows] = await pool.execute(
      "SELECT id FROM users WHERE id = ? LIMIT 1",
      [payload.sub],
    )

    if (!rows[0]) {
      return response.status(403).json({ message: "Akun anggota tidak tersedia." })
    }

    request.userId = rows[0].id
    next()
  } catch {
    response.status(401).json({ message: "Sesi login tidak valid atau sudah berakhir." })
  }
}

app.get("/api/books/:id/pdf", requireUser, async (request, response, next) => {
  const bookId = Number(request.params.id)

  if (!Number.isSafeInteger(bookId) || bookId < 1) {
    return response.status(400).json({ message: "ID buku tidak valid." })
  }

  try {
    const [rows] = await pool.execute(
      "SELECT format, pdf_data FROM books WHERE id = ? LIMIT 1",
      [bookId],
    )

    const book = rows[0]

    if (!book) {
      return response.status(404).json({ message: "Buku tidak ditemukan." })
    }

    if (book.format !== "E-Book" && book.format !== "Buku Elektronik") {
      return response
        .status(400)
        .json({ message: "PDF hanya tersedia untuk kategori E-Book." })
    }

    if (!Buffer.isBuffer(book.pdf_data) || book.pdf_data.length === 0) {
      return response
        .status(404)
        .json({ message: "PDF E-Book ini belum tersedia di database." })
    }

    response
      .type("application/pdf")
      .set("Content-Disposition", `inline; filename="ebook-${bookId}.pdf"`)
      .set("Cache-Control", "private, no-store")
      .send(book.pdf_data)
  } catch (error) {
    next(error)
  }
})

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Terlalu banyak percobaan. Coba lagi beberapa saat." },
})

app.use("/api/auth", authLimiter)

app.post("/api/auth/register", async (request, response, next) => {
  try {
    const { firstName, lastName, email, password, phone } = request.body || {}

    const normalizedEmail =
      typeof email === "string" ? email.trim().toLowerCase() : ""

    const fullName = [firstName, lastName]
      .filter((name) => typeof name === "string")
      .map((name) => name.trim())
      .join(" ")

    const normalizedPhone = typeof phone === "string" ? phone.trim() : ""

    if (
      !fullName ||
      fullName.length > 120 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) ||
      normalizedPhone.length > 24 ||
      !/^\+?[0-9][0-9\s()-]{7,22}$/.test(normalizedPhone)
    ) {
      return response.status(400).json({
        message: "Lengkapi nama, email yang valid, dan nomor telepon yang valid.",
      })
    }

    // Password Security: validasi aturan password, lalu hash dengan bcrypt
    const passwordError = validatePassword(password)
    if (passwordError) {
      return response.status(400).json({ message: passwordError })
    }

    const passwordHash = await hashPassword(password)

    const [result] = await pool.execute(
      "INSERT INTO users (full_name, email, phone, password_hash) VALUES (?, ?, ?, ?)",
      [fullName, normalizedEmail, normalizedPhone, passwordHash],
    )

    // Membuat token JWT khusus User
    const token = jwt.sign(
      { sub: String(result.insertId), role: "user" },
      jwtSecret,
      {
        algorithm: "HS256",
        audience: USER_AUDIENCE,
        expiresIn: USER_TOKEN_TTL,
      },
    )

    response.status(201).json({ token })
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") {
      return response.status(409).json({ message: "Email sudah terdaftar." })
    }

    next(error)
  }
})

app.post("/api/auth/login", async (request, response, next) => {
  try {
    const { email, password } = request.body || {}

    const normalizedEmail =
      typeof email === "string" ? email.trim().toLowerCase() : ""

    if (!normalizedEmail || typeof password !== "string") {
      return response
        .status(400)
        .json({ message: "Email dan kata sandi wajib diisi." })
    }

    const [rows] = await pool.execute(
      "SELECT id, password_hash FROM users WHERE email = ? LIMIT 1",
      [normalizedEmail],
    )

    const user = rows[0]

    // Password Security: bandingkan lewat bcrypt, bukan perbandingan langsung
    const passwordOk = await verifyPassword(password, user?.password_hash)

    if (!user || !passwordOk) {
      return response
        .status(401)
        .json({ message: "Email atau kata sandi salah." })
    }

    // Membuat token JWT khusus User
    const token = jwt.sign(
      { sub: String(user.id), role: "user" },
      jwtSecret,
      {
        algorithm: "HS256",
        audience: USER_AUDIENCE,
        expiresIn: USER_TOKEN_TTL,
      },
    )

    response.json({ token })
  } catch (error) {
    next(error)
  }
})

// Konfigurasi autentikasi Admin
const adminAuth = createAdminAuth({ pool, jwtSecret })

app.use("/api/admin", adminAuth.router)
app.use(
  "/api/admin",
  createBookRoutes({ pool, requireAdmin: adminAuth.requireAdmin }),
)
app.use(
  "/api/admin",
  createLoanRoutes({ pool, requireAdmin: adminAuth.requireAdmin }),
)
app.use(
  "/api/admin",
  createFineRoutes({ pool, requireAdmin: adminAuth.requireAdmin }),
)
app.use(
  "/api/admin",
  createDashboardRoutes({ pool, requireAdmin: adminAuth.requireAdmin }),
)

// Endpoint khusus akun anggota/user
app.use(
  "/api/user",
  createUserRoutes({
    pool,
    jwtSecret,
    userAudience: USER_AUDIENCE,
  }),
)

app.use((error, _request, response, next) => {
  console.error("API request failed:", error)

  if (response.headersSent) return next(error)

  response.status(500).json({ message: "Terjadi kesalahan pada server." })
})

// Vercel menjalankan app ini sebagai serverless function lewat api/index.js,
// jadi tidak boleh memanggil app.listen() di sana.
export default app

if (!process.env.VERCEL) {
  try {
    await pool.query("SELECT 1")

    app.listen(port, () => {
      console.log(`SmartLib API berjalan di http://localhost:${port}`)
    })
  } catch (error) {
    console.error("Tidak dapat terhubung ke MySQL:", error.message)
    await pool.end()
    process.exitCode = 1
  }
}