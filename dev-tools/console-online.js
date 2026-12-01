// =====================================================
// SmartLib UNS — Konsol testing ONLINE (di website, /dev-console)
//
// Dipasang oleh server/index.js HANYA jika:
//   DEV_CONSOLE_ENABLED=true
//   DEV_CONSOLE_PASSWORD=<minimal 12 karakter>
// Tanpa keduanya, rute /dev-console tidak ada sama sekali (404).
//
// PERINGATAN: konsol ini mengubah/menghapus data pinjaman, denda, dan stok
// di database yang dipakai website. Matikan (hapus DEV_CONSOLE_ENABLED)
// setelah selesai testing.
//
// Perlindungan:
//   - Basic Auth (kata sandi dibandingkan dengan timing-safe compare)
//   - Maks. 10 percobaan sandi salah per IP per 15 menit (lalu 429)
//   - Semua request selain GET wajib header X-Dev-Console (anti-CSRF)
//   - noindex, no-store, dan tidak boleh di-embed (frame)
// =====================================================
import crypto from "node:crypto"
import { getDbConfig } from "../server/db-config.js"
import { createDevConsole } from "./console-core.js"

export const DEV_CONSOLE_PATH = "/dev-console"
export const MIN_PASSWORD_LENGTH = 12

const MAX_FAILED = 10
const WINDOW_MS = 15 * 60 * 1000
const failures = new Map() // ip -> { count, resetAt }

const digest = (value) => crypto.createHash("sha256").update(value).digest()

function passwordMatches(input, expected) {
  return crypto.timingSafeEqual(digest(input), digest(expected))
}

function readBasicPassword(header) {
  if (typeof header !== "string" || !header.startsWith("Basic ")) return null
  const decoded = Buffer.from(header.slice(6), "base64").toString("utf8")
  const separator = decoded.indexOf(":")
  return separator === -1 ? null : decoded.slice(separator + 1)
}

export function mountDevConsole(app, { password, jwtSecret }) {
  const router = createDevConsole({
    // Konsol memakai tanggal sebagai teks, jadi pool-nya dibuat sendiri
    dbConfig: getDbConfig({ dateStrings: true, connectionLimit: 2 }),
    jwtSecret,
    storage: "db",
  })

  app.use(DEV_CONSOLE_PATH, (req, res, next) => {
    res.set({
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex, nofollow",
      "X-Frame-Options": "DENY",
      "X-Content-Type-Options": "nosniff",
    })

    const now = Date.now()
    const ip = req.ip || "unknown"
    const record = failures.get(ip)
    if (record && record.resetAt < now) failures.delete(ip)

    const current = failures.get(ip)
    if (current && current.count >= MAX_FAILED) {
      res.set("Retry-After", String(Math.ceil((current.resetAt - now) / 1000)))
      return res
        .status(429)
        .json({ message: "Terlalu banyak percobaan. Coba lagi beberapa menit lagi." })
    }

    const supplied = readBasicPassword(req.headers.authorization)
    if (supplied === null || !passwordMatches(supplied, password)) {
      if (supplied !== null) {
        const entry = failures.get(ip) || { count: 0, resetAt: now + WINDOW_MS }
        entry.count += 1
        failures.set(ip, entry)
      }
      res.set("WWW-Authenticate", 'Basic realm="SmartLib Konsol Testing", charset="UTF-8"')
      return res.status(401).send("Butuh kata sandi.")
    }

    failures.delete(ip)
    next()
  }, router)
}
