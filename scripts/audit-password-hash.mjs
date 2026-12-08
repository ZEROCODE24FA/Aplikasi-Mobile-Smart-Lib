// Audit BACA-SAJA: memeriksa apakah kolom password_hash berisi hash bcrypt.
// Tidak mengubah data, tidak menampilkan email maupun hash lengkap.
// Jalankan dari root project: node scripts/audit-password-hash.mjs
import "dotenv/config"
import mysql from "mysql2/promise"
import { getDbConfig } from "../server/db-config.js"
import { isHashed } from "../server/password-security.js"

const TARGETS = ["users", "admins"]
const pool = mysql.createPool(getDbConfig())

try {
  for (const table of TARGETS) {
    const [rows] = await pool.query(`SELECT id, password_hash FROM ${table}`)
    const report = rows.map((row) => ({
      id: row.id,
      awal_hash: String(row.password_hash).slice(0, 7),
      panjang: String(row.password_hash).length,
      status: isHashed(row.password_hash) ? "HASH BCRYPT" : "BUKAN HASH!",
    }))
    console.log(`\nTabel ${table}: ${rows.length} baris`)
    console.table(report)
  }
} catch (error) {
  console.error("Audit gagal:", error.message)
  process.exitCode = 1
} finally {
  await pool.end()
}