// Tes modul password-security.js tanpa database.
// Jalankan dari root project: node scripts/test-password-module.mjs
import "dotenv/config"
import { hashPassword, verifyPassword, validatePassword, isHashed } from "../server/password-security.js"

const results = []
const check = (name, expected, actual) =>
  results.push({
    Skenario: name,
    Diharapkan: expected,
    Aktual: actual,
    Status: expected === actual ? "PASS" : "FAIL",
  })

const hash1 = await hashPassword("Rahasia123")
const hash2 = await hashPassword("Rahasia123")

console.log("Password asli : Rahasia123")
console.log("Hash 1        :", hash1)
console.log("Hash 2        :", hash2)

check("Hasil berupa hash bcrypt", true, isHashed(hash1))
check("Hash tidak sama dengan password asli", true, hash1 !== "Rahasia123")
check("Password sama, hash berbeda (salt unik)", true, hash1 !== hash2)
check("Password benar diterima", true, await verifyPassword("Rahasia123", hash1))
check("Password salah ditolak", false, await verifyPassword("Salah12345", hash1))
check("Plaintext di database ditolak", false, await verifyPassword("Rahasia123", "Rahasia123"))
check("Akun tidak ada ditolak", false, await verifyPassword("Rahasia123", undefined))
check("Password pendek ditolak", true, validatePassword("abc") !== null)
check("Password tanpa angka ditolak", true, validatePassword("abcdefGH") !== null)
check("Password valid lolos aturan", true, validatePassword("Rahasia123") === null)

console.table(results)

const failed = results.filter((r) => r.Status === "FAIL").length
console.log(failed === 0 ? "SEMUA TES PASS" : `${failed} TES GAGAL`)
process.exitCode = failed === 0 ? 0 : 1