// Tes API password security. Jalankan: node scripts/test-password-api.mjs
// Untuk Vercel: $env:BASE_URL="https://NAMA-PROJECT.vercel.app"; node scripts/test-password-api.mjs
const BASE = process.env.BASE_URL || "http://localhost:3001"
const stamp = Date.now()
const PASS = "Rahasia123"
const results = []

async function post(path, body) {
  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  })
  return res.status
}

const check = (name, expected, actual) =>
  results.push({
    Skenario: name,
    Diharapkan: expected,
    Aktual: actual,
    Status: expected === actual ? "PASS" : "FAIL",
  })

const user = (n, password) => ({
  firstName: "Demo",
  lastName: String(n),
  email: `demo${stamp}${n}@mail.com`,
  phone: "081234567890",
  password,
})

check("Register password valid", 201, await post("/api/auth/register", user(1, PASS)))
check("Register user 2, password sama", 201, await post("/api/auth/register", user(2, PASS)))
check("Register password pendek", 400, await post("/api/auth/register", user(3, "abc")))
check("Register tanpa huruf besar/angka", 400, await post("/api/auth/register", user(4, "abcdefgh")))
check("Login password benar", 200, await post("/api/auth/login", { email: user(1).email, password: PASS }))
check("Login password salah", 401, await post("/api/auth/login", { email: user(1).email, password: "Salah12345" }))
check("Login email tidak terdaftar", 401, await post("/api/auth/login", { email: `tidakada${stamp}@mail.com`, password: PASS }))

const adminEmail = process.env.ADMIN_EMAIL || "admin@uns.ac.id"
check("Admin login password salah", 401, await post("/api/admin/login", { email: adminEmail, password: "Salah12345" }))
if (process.env.ADMIN_PASSWORD) {
  check("Admin login password benar", 200, await post("/api/admin/login", { email: adminEmail, password: process.env.ADMIN_PASSWORD }))
}

console.table(results)
const failed = results.filter((r) => r.Status === "FAIL").length
console.log(failed === 0 ? "SEMUA TES PASS" : `${failed} TES GAGAL`)
console.log(`Cek di database: demo${stamp}1@mail.com dan demo${stamp}2@mail.com`)
process.exitCode = failed === 0 ? 0 : 1