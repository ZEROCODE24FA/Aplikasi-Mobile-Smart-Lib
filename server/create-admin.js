// Membuat (atau mengganti sandi) akun admin.
//
// Pemakaian, dari root proyek:
//   node server/create-admin.js "Nama Admin" admin@uns.ac.id
// Sandi akan ditanya di terminal (tidak ditampilkan), tidak tersimpan di kode.
//
// Untuk skrip otomatis, sandi bisa lewat env: ADMIN_PASSWORD=... node server/create-admin.js ...
import "dotenv/config"
import mysql from "mysql2/promise"
import readline from "node:readline"
import { getDbConfig } from "./db-config.js"
import { hashPassword, validatePassword } from "./password-security.js"

const [fullName, rawEmail] = process.argv.slice(2)
const email = (rawEmail || "").trim().toLowerCase()

if (!fullName || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  console.error('Pemakaian: node server/create-admin.js "Nama Admin" email@contoh.com')
  process.exit(1)
}

function askHidden(question) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
      terminal: true,
    })
    const write = rl._writeToOutput
    rl.stdoutMuted = false
    rl._writeToOutput = function (text) {
      if (rl.stdoutMuted) return
      write.call(rl, text)
    }
    rl.question(question, (answer) => {
      rl.close()
      process.stdout.write("\n")
      resolve(answer)
    })
    rl.stdoutMuted = true
  })
}

let password = process.env.ADMIN_PASSWORD
if (!password) {
  password = await askHidden("Kata sandi admin (min. 8, huruf besar, kecil, angka): ")
  const again = await askHidden("Ulangi kata sandi: ")
  if (password !== again) {
    console.error("Kata sandi tidak sama.")
    process.exit(1)
  }
}

const passwordError = validatePassword(password)
if (passwordError) {
  console.error(passwordError)
  process.exit(1)
}

const pool = mysql.createPool(getDbConfig())

try {
  const hash = await hashPassword(password)
  await pool.execute(
    `INSERT INTO admins (full_name, email, password_hash)
     VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE full_name = VALUES(full_name),
                             password_hash = VALUES(password_hash),
                             is_active = 1`,
    [fullName.trim(), email, hash],
  )
  console.log(`Akun admin siap: ${email}`)
} catch (error) {
  console.error("Gagal membuat admin:", error.message)
  process.exitCode = 1
} finally {
  await pool.end()
}