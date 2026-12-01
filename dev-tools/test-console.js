// =====================================================
// SmartLib UNS — KONSOL TESTING (khusus pengembangan)
//
// Satu alat untuk berperan sebagai ADMIN maupun USER, tanpa batasan
// waktu/stok/alur, plus "mesin waktu" untuk menggeser tanggal data.
//
// Jalankan dari folder proyek (supaya .env terbaca):
//   node dev-tools/test-console.js
// lalu buka http://localhost:3010
//
// KEAMANAN: hanya mendengarkan di 127.0.0.1, menolak NODE_ENV=production,
// dan menolak database non-lokal kecuali memakai --force-remote.
// Untuk akses online (kata sandi), lihat console-online.js.
// =====================================================

import "dotenv/config"
import express from "express"
import { getDbConfig } from "../server/db-config.js"
import { createDevConsole } from "./console-core.js"

const PORT = Number(process.env.DEV_CONSOLE_PORT || 3010)
const dbHost = process.env.MYSQL_HOST || "localhost"
const LOCAL_HOSTS = ["localhost", "127.0.0.1", "::1"]

if (process.env.NODE_ENV === "production") {
  console.error("Konsol testing menolak berjalan dengan NODE_ENV=production.")
  process.exit(1)
}
if (!LOCAL_HOSTS.includes(dbHost) && !process.argv.includes("--force-remote")) {
  console.error(
    `Database ${dbHost} bukan lokal. Konsol ini mengubah/menghapus data, ` +
      "jadi ditolak. Tambahkan --force-remote kalau kamu benar-benar yakin.",
  )
  process.exit(1)
}

const jwtSecret = process.env.JWT_SECRET
if (!jwtSecret || jwtSecret.length < 32) {
  console.error("JWT_SECRET di .env belum diisi (minimal 32 karakter).")
  process.exit(1)
}

const consoleRouter = createDevConsole({
  dbConfig: getDbConfig({ connectionLimit: 5 }),
  jwtSecret,
  storage: "file",
})

const app = express()
app.disable("x-powered-by")

// Perlindungan: hanya host lokal (mencegah situs lain menembak
// localhost:3010 dari browser-mu).
app.use((req, res, next) => {
  const host = String(req.headers.host || "")
  if (![`localhost:${PORT}`, `127.0.0.1:${PORT}`].includes(host)) {
    return res.status(403).json({ message: "Host ditolak." })
  }
  next()
})

app.use(consoleRouter)
app.use((_req, res) => res.status(404).json({ message: "Tidak ditemukan." }))

try {
  const mysql = (await import("mysql2/promise")).default
  const probe = await mysql.createConnection(getDbConfig())
  await probe.query("SELECT 1")
  await probe.end()

  app.listen(PORT, "127.0.0.1", () => {
    console.log(`\n  Konsol testing SmartLib: http://localhost:${PORT}\n`)
    console.log("  (hanya lokal — jangan dipakai di produksi)\n")
  })
} catch (error) {
  console.error("Tidak dapat terhubung ke MySQL:", error.message)
  process.exit(1)
}
