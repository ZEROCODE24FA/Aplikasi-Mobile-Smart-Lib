import cors from "cors"
import "dotenv/config"
import { sqlInjectionGuard } from "./sql-safety.js"
import { createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto"
import express from "express"
import { rateLimit } from "express-rate-limit"
import helmet from "helmet"
import jwt from "jsonwebtoken"
import mysql from "mysql2/promise"
import nodemailer from "nodemailer"
import { createAdminAuth } from "./admin-routes.js"
import { createBookRoutes } from "./admin-books.js"
import { createLoanRoutes } from "./admin-loans.js"
import { createFineRoutes } from "./admin-fines.js"
import { createDashboardRoutes } from "./admin-dashboard.js"
import { createUserRoutes } from "./user-routes.js"
import { expireStalePickups, HOLDING_STATUSES_SQL } from "./pickups.js"
import { getDbConfig } from "./db-config.js"
import { hashPassword, validatePassword, verifyPassword } from "./password-security.js"
// --- [RECAPTCHA START: import helper verifikasi] ---
import { verifyRecaptchaToken } from "./captcha-verify.js"
// --- [RECAPTCHA END: import helper verifikasi] ---
import { createLogRoutes } from "./admin-logs.js"
import {
  activityMonitor,
  initActivityLog,
  logEvent,
  logServerError,
} from "./activity-log.js"
import {
  formatRemainingDuration,
  getActiveLockStatus,
  LOCKOUT_DURATION_MINUTES,
  MAX_FAILED_LOGIN_ATTEMPTS,
  recordFailedLoginAttempt,
  resetLoginLockout,
} from "./account-lockout.js"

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
initActivityLog(pool)
const smtpHost = process.env.SMTP_HOST?.trim()
const smtpUser = process.env.SMTP_USER?.trim()
const smtpPassword = process.env.SMTP_PASSWORD
const smtpFrom = process.env.SMTP_FROM?.trim()
const smtpPort = Number(process.env.SMTP_PORT || 587)
const otpTransport =
  smtpHost &&
    smtpUser &&
    smtpPassword &&
    smtpFrom &&
    Number.isInteger(smtpPort) &&
    smtpPort > 0 &&
    smtpPort <= 65535
    ? nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: process.env.SMTP_SECURE === "true" || smtpPort === 465,
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
      auth: { user: smtpUser, pass: smtpPassword },
    })
    : null

// --- [RECAPTCHA START: fungsi enforceCaptcha] ---
async function enforceCaptcha(request, response) {
  const token = request.body?.captchaToken
  const ip =
    request.headers["x-forwarded-for"]?.toString().split(",")[0]?.trim() ||
    request.socket?.remoteAddress ||
    ""

  const result = await verifyRecaptchaToken(token, ip)
  if (!result.ok) {
    await logEvent({
      level: "warn",
      type: "AUTH_FAILURE",
      message: "Verifikasi CAPTCHA gagal",
      request,
      status: result.status,
      details: { reason: "captcha_gagal" },
    })
    response.status(result.status).json({ message: result.message })
    return false
  }
  return true
}
// --- [RECAPTCHA END: fungsi enforceCaptcha] ---

function hashEmailOtp(challengeId, code) {
  return createHmac("sha256", jwtSecret)
    .update(`${challengeId}:${code}`)
    .digest("hex")
}

async function createEmailOtpChallenge({
  purpose,
  email,
  userId = null,
  registration = null,
}) {
  if (!otpTransport) {
    const error = new Error(
      "Pengiriman email belum dikonfigurasi. Hubungi administrator.",
    )
    error.status = 503
    throw error
  }

  const challengeId = randomBytes(32).toString("hex")
  const code = String(randomInt(100000, 1000000))

  await pool.execute(
    `DELETE FROM email_otp_challenges
      WHERE expires_at <= UTC_TIMESTAMP()
         OR (purpose = 'login' AND user_id = ?)
         OR (purpose = 'register' AND registration_email = ?)`,
    [userId, email],
  )
  await pool.execute(
    `INSERT INTO email_otp_challenges
       (challenge_id, purpose, user_id, registration_full_name,
        registration_email, registration_phone, registration_password_hash,
        code_hash, expires_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, DATE_ADD(UTC_TIMESTAMP(), INTERVAL 2 MINUTE))`,
    [
      challengeId,
      purpose,
      userId,
      registration?.fullName ?? null,
      registration?.email ?? null,
      registration?.phone ?? null,
      registration?.passwordHash ?? null,
      hashEmailOtp(challengeId, code),
    ],
  )

  try {
    await otpTransport.sendMail({
      from: smtpFrom,
      to: email,
      subject:
        purpose === "register"
          ? "Verifikasi email SmartLib UNS"
          : "Kode masuk SmartLib UNS",
      text: `Kode OTP SmartLib UNS kamu: ${code}. Kode berlaku selama 2 menit dan hanya dapat digunakan sekali.`,
      html: `<div style="font-family:Arial,sans-serif;color:#252525;max-width:480px;margin:auto;padding:28px"><p style="color:#1d8fe1;font-weight:bold">SMARTLIB UNS</p><h1 style="font-size:22px">Verifikasi email</h1><p>Masukkan kode berikut untuk ${purpose === "register" ? "menyelesaikan pendaftaran" : "melanjutkan proses masuk"}. Kode berlaku selama 2 menit dan hanya dapat digunakan sekali.</p><p style="font-size:32px;font-weight:bold;letter-spacing:8px;color:#0f4c81">${code}</p><p style="color:#777;font-size:13px">Jika kamu tidak meminta kode ini, abaikan email ini.</p></div>`,
    })
  } catch (error) {
    await pool.execute(
      "DELETE FROM email_otp_challenges WHERE challenge_id = ?",
      [challengeId],
    )
    console.error("Email OTP delivery failed:", error)
    const deliveryError = new Error(
      "Email kode OTP gagal dikirim. Silakan coba beberapa saat lagi.",
    )
    deliveryError.status = 502
    throw deliveryError
  }

  return challengeId
}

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

app.use(cors({ origin: /^http:\/\/localhost:\d+$/ }))
app.use(helmet())
app.use(express.json({ limit: "16kb" }))
app.use(activityMonitor)
app.use(sqlInjectionGuard)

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
  limit: 40,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Terlalu banyak percobaan. Coba lagi beberapa saat." },
})

app.use("/api/auth", authLimiter)

app.post("/api/auth/register", async (request, response, next) => {
  try {
    // --- [RECAPTCHA START: cek captcha saat registrasi] ---
    if (!(await enforceCaptcha(request, response))) return
    // --- [RECAPTCHA END: cek captcha saat registrasi] ---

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

    const [existingUsers] = await pool.execute(
      "SELECT id FROM users WHERE email = ? LIMIT 1",
      [normalizedEmail],
    )
    if (existingUsers.length > 0) {
      return response.status(409).json({ message: "Email sudah terdaftar." })
    }

    const passwordHash = await hashPassword(password)
    const challengeId = await createEmailOtpChallenge({
      purpose: "register",
      email: normalizedEmail,
      registration: {
        fullName,
        email: normalizedEmail,
        phone: normalizedPhone,
        passwordHash,
      },
    })

    response.status(202).json({ challengeId })
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") {
      return response.status(409).json({ message: "Email sudah terdaftar." })
    }
    if (error.status) {
      return response.status(error.status).json({ message: error.message })
    }

    next(error)
  }
})

app.post("/api/auth/login", async (request, response, next) => {
  try {
    // --- [RECAPTCHA START: cek captcha saat login] ---
    if (!(await enforceCaptcha(request, response))) return
    // --- [RECAPTCHA END: cek captcha saat login] ---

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

    if (user) {
      const lockStatus = await getActiveLockStatus(pool, "users", user.id)
      if (lockStatus.isLocked) {
        await logEvent({
          level: "warn",
          type: "AUTH_FAILURE",
          message: "Login anggota ditolak: akun masih terkunci",
          request,
          status: 423,
          actor: { type: "user", id: user.id, email: normalizedEmail },
          details: {
            reason: "akun_terkunci",
            retryAfterSeconds: lockStatus.retryAfterSeconds,
          },
        })
        return response
          .status(423)
          .set("Retry-After", String(lockStatus.retryAfterSeconds))
          .json({
            message: `Akun terkunci sementara karena terlalu banyak percobaan gagal. Silakan coba lagi dalam ${formatRemainingDuration(lockStatus.retryAfterSeconds)}.`,
            retryAfterSeconds: lockStatus.retryAfterSeconds,
          })
      }
    }

    // Password Security: bandingkan lewat bcrypt, bukan perbandingan langsung
    const passwordOk = await verifyPassword(password, user?.password_hash)

    if (!user || !passwordOk) {
      if (user) {
        const lockResult = await recordFailedLoginAttempt(pool, "users", user.id)

        if (lockResult.locked) {
          await logEvent({
            level: "warn",
            type: "AUTH_FAILURE",
            message: `Akun anggota dikunci ${LOCKOUT_DURATION_MINUTES} menit setelah ${MAX_FAILED_LOGIN_ATTEMPTS} kali salah sandi`,
            request,
            status: 423,
            actor: { type: "user", id: user.id, email: normalizedEmail },
            details: {
              reason: "akun_dikunci_sementara",
              attempts: lockResult.attempts,
              retryAfterSeconds: lockResult.retryAfterSeconds,
            },
          })
          return response
            .status(423)
            .set("Retry-After", String(lockResult.retryAfterSeconds))
            .json({
              message: `Anda sudah ${MAX_FAILED_LOGIN_ATTEMPTS} kali salah memasukkan kata sandi. Akun dikunci selama ${LOCKOUT_DURATION_MINUTES} menit.`,
              retryAfterSeconds: lockResult.retryAfterSeconds,
            })
        }

        await logEvent({
          level: "warn",
          type: "AUTH_FAILURE",
          message: "Login anggota gagal",
          request,
          status: 401,
          actor: { type: "user", id: user.id, email: normalizedEmail },
          details: {
            reason: "password_salah",
            attempts: lockResult.attempts,
            remainingAttempts: lockResult.remainingAttempts,
          },
        })

        return response.status(401).json({
          message: `Email atau kata sandi salah. Sisa percobaan: ${lockResult.remainingAttempts} kali lagi sebelum dikunci ${LOCKOUT_DURATION_MINUTES} menit.`,
        })
      }

      await logEvent({
        level: "warn",
        type: "AUTH_FAILURE",
        message: "Login anggota gagal",
        request,
        status: 401,
        actor: { type: "user", id: null, email: normalizedEmail },
        details: { reason: "email_tidak_terdaftar" },
      })
      return response
        .status(401)
        .json({ message: "Email atau kata sandi salah." })
    }

    await resetLoginLockout(pool, "users", user.id)

    const challengeId = await createEmailOtpChallenge({
      purpose: "login",
      email: normalizedEmail,
      userId: user.id,
    })
    response.json({ challengeId })
  } catch (error) {
    if (error.status) {
      return response.status(error.status).json({ message: error.message })
    }
    next(error)
  }
})

app.post("/api/auth/login/verify-otp", async (request, response, next) => {
  const { challengeId, code } = request.body || {}

  if (
    typeof challengeId !== "string" ||
    !/^[a-f0-9]{64}$/.test(challengeId) ||
    typeof code !== "string" ||
    !/^\d{6}$/.test(code)
  ) {
    return response.status(400).json({ message: "Kode OTP tidak valid." })
  }

  let connection
  try {
    connection = await pool.getConnection()
    await connection.beginTransaction()

    const [rows] = await connection.execute(
      `SELECT purpose, user_id, registration_full_name,
              registration_email, registration_phone,
              registration_password_hash, code_hash, attempts,
              expires_at <= UTC_TIMESTAMP() AS expired
         FROM email_otp_challenges
        WHERE challenge_id = ?
        FOR UPDATE`,
      [challengeId],
    )
    const challenge = rows[0]

    if (!challenge) {
      await connection.commit()
      await logEvent({
        level: "warn",
        type: "AUTH_FAILURE",
        message: "Verifikasi OTP gagal",
        request,
        status: 401,
        details: { reason: "otp_tidak_ditemukan_atau_sudah_dipakai" },
      })
      return response
        .status(401)
        .json({ message: "Kode OTP tidak valid atau sudah digunakan." })
    }

    let actorEmail = challenge.registration_email ?? null
    if (!actorEmail && challenge.user_id) {
      const [userRows] = await connection.execute(
        "SELECT email FROM users WHERE id = ? LIMIT 1",
        [challenge.user_id],
      )
      actorEmail = userRows[0]?.email ?? null
    }

    const otpActor = {
      type: "user",
      id: challenge.user_id ?? null,
      email: actorEmail,
    }

    if (challenge.expired) {
      await connection.execute(
        "DELETE FROM email_otp_challenges WHERE challenge_id = ?",
        [challengeId],
      )
      await connection.commit()
      await logEvent({
        level: "warn",
        type: "AUTH_FAILURE",
        message: "Verifikasi OTP gagal: kedaluwarsa",
        request,
        status: 410,
        actor: otpActor,
        details: { reason: "otp_kedaluwarsa", purpose: challenge.purpose },
      })
      return response
        .status(410)
        .json({
          message:
            challenge.purpose === "register"
              ? "Kode OTP kedaluwarsa. Silakan daftar kembali."
              : "Kode OTP kedaluwarsa. Silakan masuk kembali.",
        })
    }

    if (challenge.attempts >= 3) {
      await connection.execute(
        "DELETE FROM email_otp_challenges WHERE challenge_id = ?",
        [challengeId],
      )
      await connection.commit()
      await logEvent({
        level: "warn",
        type: "AUTH_FAILURE",
        message: "Verifikasi OTP ditolak: batas percobaan tercapai",
        request,
        status: 429,
        actor: otpActor,
        details: { reason: "batas_percobaan_otp", purpose: challenge.purpose },
      })
      return response.status(429).json({
        message:
          challenge.purpose === "register"
            ? "Batas percobaan OTP tercapai. Silakan daftar kembali."
            : "Batas percobaan OTP tercapai. Silakan masuk kembali.",
      })
    }

    const expectedHash = Buffer.from(hashEmailOtp(challengeId, code), "hex")
    const storedHash = Buffer.from(challenge.code_hash, "hex")
    const codeMatches =
      storedHash.length === expectedHash.length &&
      timingSafeEqual(storedHash, expectedHash)

    if (!codeMatches) {
      const attempts = challenge.attempts + 1
      if (attempts >= 3) {
        await connection.execute(
          "DELETE FROM email_otp_challenges WHERE challenge_id = ?",
          [challengeId],
        )
      } else {
        await connection.execute(
          "UPDATE email_otp_challenges SET attempts = ? WHERE challenge_id = ?",
          [attempts, challengeId],
        )
      }
      await connection.commit()
      await logEvent({
        level: "warn",
        type: "AUTH_FAILURE",
        message: "Verifikasi OTP gagal: kode salah",
        request,
        status: attempts >= 3 ? 429 : 401,
        actor: otpActor,
        details: { reason: "otp_salah", attempts, purpose: challenge.purpose },
      })
      return response.status(attempts >= 3 ? 429 : 401).json({
        message:
          attempts >= 3
            ? challenge.purpose === "register"
              ? "Batas percobaan OTP tercapai. Silakan daftar kembali."
              : "Batas percobaan OTP tercapai. Silakan masuk kembali."
            : "Kode OTP salah.",
      })
    }

    let userId = challenge.user_id
    if (challenge.purpose === "register") {
      const [result] = await connection.execute(
        `INSERT INTO users (full_name, email, phone, password_hash)
         VALUES (?, ?, ?, ?)`,
        [
          challenge.registration_full_name,
          challenge.registration_email,
          challenge.registration_phone,
          challenge.registration_password_hash,
        ],
      )
      userId = result.insertId
    } else if (challenge.purpose !== "login" || !userId) {
      throw new Error("Stored email OTP challenge has an invalid purpose.")
    }

    await connection.execute(
      "DELETE FROM email_otp_challenges WHERE challenge_id = ?",
      [challengeId],
    )
    await connection.commit()

    await logEvent({
      type: "AUTH_SUCCESS",
      message:
        challenge.purpose === "register"
          ? "Registrasi anggota berhasil (OTP terverifikasi)"
          : "Login anggota berhasil (OTP terverifikasi)",
      request,
      status: 200,
      actor: { type: "user", id: userId, email: actorEmail },
    })

    const token = jwt.sign(
      { sub: String(userId), role: "user" },
      jwtSecret,
      {
        algorithm: "HS256",
        audience: USER_AUDIENCE,
        expiresIn: USER_TOKEN_TTL,
      },
    )

    response.json({ token })
  } catch (error) {
    if (connection) await connection.rollback()
    if (error.code === "ER_DUP_ENTRY") {
      await pool.execute(
        "DELETE FROM email_otp_challenges WHERE challenge_id = ?",
        [challengeId],
      )
      return response.status(409).json({ message: "Email sudah terdaftar." })
    }
    next(error)
  } finally {
    connection?.release()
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

app.use(
  "/api/admin",
  createLogRoutes({ pool, requireAdmin: adminAuth.requireAdmin }),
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

app.use(async (error, request, response, next) => {
  console.error("API request failed:", error)
  await logServerError(error, request)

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
