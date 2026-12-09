import express from "express"
import { rateLimit } from "express-rate-limit"
import jwt from "jsonwebtoken"
import { verifyPassword } from "./password-security.js"
import { logEvent } from "./activity-log.js"
import {
  formatRemainingDuration,
  getActiveLockStatus,
  LOCKOUT_DURATION_MINUTES,
  MAX_FAILED_LOGIN_ATTEMPTS,
  recordFailedLoginAttempt,
  resetLoginLockout,
} from "./account-lockout.js"

// Token admin memakai "audience" khusus dan klaim role, sehingga:
// - token anggota (hanya punya "sub") tidak bisa dipakai di endpoint admin
// - token admin tidak bisa dipakai sebagai token anggota
const ADMIN_AUDIENCE = "smartlib-admin"
const ADMIN_TOKEN_TTL = "2h"

export function createAdminAuth({ pool, jwtSecret }) {
  const router = express.Router()

  const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    skipSuccessfulRequests: true,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { message: "Terlalu banyak percobaan. Coba lagi beberapa saat." },
  })

  // Middleware untuk menjaga endpoint admin lainnya.
  async function requireAdmin(request, response, next) {
    try {
      const header = request.headers.authorization || ""
      const token = header.startsWith("Bearer ") ? header.slice(7) : ""
      if (!token) {
        return response.status(401).json({ message: "Perlu login admin." })
      }

      let payload
      try {
        payload = jwt.verify(token, jwtSecret, {
          algorithms: ["HS256"],
          audience: ADMIN_AUDIENCE,
        })
      } catch {
        return response
          .status(401)
          .json({ message: "Sesi admin tidak valid atau sudah berakhir." })
      }

      if (payload.role !== "admin") {
        return response.status(403).json({ message: "Akses ditolak." })
      }

      // Cek ke database: admin yang dinonaktifkan/dihapus langsung kehilangan akses.
      const [rows] = await pool.execute(
        "SELECT id, full_name, email FROM admins WHERE id = ? AND is_active = 1 LIMIT 1",
        [payload.sub],
      )
      if (!rows[0]) {
        return response.status(403).json({ message: "Akses ditolak." })
      }

      request.admin = rows[0]
      next()
    } catch (error) {
      next(error)
    }
  }

  router.post("/login", loginLimiter, async (request, response, next) => {
    try {
      const { email, password } = request.body || {}
      const normalizedEmail =
        typeof email === "string" ? email.trim().toLowerCase() : ""

      if (!normalizedEmail || typeof password !== "string" || !password) {
        return response
          .status(400)
          .json({ message: "Email dan kata sandi wajib diisi." })
      }

      const [rows] = await pool.execute(
        "SELECT id, full_name, email, password_hash FROM admins WHERE email = ? AND is_active = 1 LIMIT 1",
        [normalizedEmail],
      )
      const admin = rows[0]

      if (admin) {
        const lockStatus = await getActiveLockStatus(pool, "admins", admin.id)
        if (lockStatus.isLocked) {
          await logEvent({
            level: "warn",
            type: "AUTH_FAILURE",
            message: "Login admin ditolak: akun masih terkunci",
            request,
            status: 423,
            actor: { type: "admin", id: admin.id, email: normalizedEmail },
            details: {
              reason: "akun_terkunci",
              retryAfterSeconds: lockStatus.retryAfterSeconds,
            },
          })
          return response
            .status(423)
            .set("Retry-After", String(lockStatus.retryAfterSeconds))
            .json({
              message: `Akun admin terkunci sementara. Silakan coba lagi dalam ${formatRemainingDuration(lockStatus.retryAfterSeconds)}.`,
              retryAfterSeconds: lockStatus.retryAfterSeconds,
            })
        }
      }

      const valid = await verifyPassword(password, admin?.password_hash)

      if (!admin || !valid) {
        if (admin) {
          const lockResult = await recordFailedLoginAttempt(pool, "admins", admin.id)

          if (lockResult.locked) {
            await logEvent({
              level: "warn",
              type: "AUTH_FAILURE",
              message: `Akun admin dikunci ${LOCKOUT_DURATION_MINUTES} menit setelah ${MAX_FAILED_LOGIN_ATTEMPTS} kali salah sandi`,
              request,
              status: 423,
              actor: { type: "admin", id: admin.id, email: normalizedEmail },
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
            message: "Login admin gagal",
            request,
            status: 401,
            actor: { type: "admin", id: admin.id, email: normalizedEmail },
            details: {
              reason: "password_salah",
              attempts: lockResult.attempts,
              remainingAttempts: lockResult.remainingAttempts,
            },
          })
          return response.status(401).json({
            message: `Email atau kata sandi admin salah. Sisa percobaan: ${lockResult.remainingAttempts} kali lagi sebelum dikunci ${LOCKOUT_DURATION_MINUTES} menit.`,
          })
        }

        await logEvent({
          level: "warn",
          type: "AUTH_FAILURE",
          message: "Login admin gagal",
          request,
          status: 401,
          actor: { type: "admin", id: null, email: normalizedEmail },
          details: { reason: "email_tidak_terdaftar_atau_nonaktif" },
        })
        return response
          .status(401)
          .json({ message: "Email atau kata sandi admin salah." })
      }

      await resetLoginLockout(pool, "admins", admin.id)

      await pool.execute(
        "UPDATE admins SET last_login_at = CURRENT_TIMESTAMP WHERE id = ?",
        [admin.id],
      )

      await logEvent({
        type: "AUTH_SUCCESS",
        message: "Login admin berhasil",
        request,
        status: 200,
        actor: { type: "admin", id: admin.id, email: admin.email },
      })

      const token = jwt.sign({ sub: String(admin.id), role: "admin" }, jwtSecret, {
        algorithm: "HS256",
        audience: ADMIN_AUDIENCE,
        expiresIn: ADMIN_TOKEN_TTL,
      })

      response.json({
        token,
        admin: { id: admin.id, name: admin.full_name, email: admin.email },
      })
    } catch (error) {
      next(error)
    }
  })

  // Dipakai dashboard untuk mengecek apakah sesi masih valid.
  router.get("/me", requireAdmin, (request, response) => {
    const { id, full_name: name, email } = request.admin
    response.json({ admin: { id, name, email } })
  })

  return { router, requireAdmin }
}