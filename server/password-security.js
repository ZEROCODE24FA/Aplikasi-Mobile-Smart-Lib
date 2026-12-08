// server/password-security.js
// Semua logika keamanan password ada di file ini.
import bcrypt from "bcryptjs"

// COST = jumlah putaran hashing (2^COST). Makin besar makin lambat, makin sulit di-brute force.
const COST = Number(process.env.BCRYPT_COST || 12)

// bcrypt hanya membaca 72 byte pertama password, sisanya diabaikan.
const MAX_PASSWORD_BYTES = 72

// Bentuk hash bcrypt yang sah: $2b$12$ + 53 karakter (total 60 karakter)
const BCRYPT_FORMAT = /^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/

// Hash palsu untuk menyamakan waktu respons saat akun tidak ditemukan (lihat verifyPassword).
const DUMMY_HASH = bcrypt.hashSync("password-palsu-untuk-penyamaan-waktu", COST)

// 1) Aturan password. Mengembalikan pesan error, atau null kalau valid.
export function validatePassword(password) {
  if (typeof password !== "string") return "Kata sandi wajib diisi."
  if (password.length < 8) return "Kata sandi minimal 8 karakter."
  if (Buffer.byteLength(password, "utf8") > MAX_PASSWORD_BYTES)
    return "Kata sandi maksimal 72 karakter."
  if (!/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/[0-9]/.test(password))
    return "Kata sandi harus mengandung huruf besar, huruf kecil, dan angka."
  return null
}

// 2) Mengubah password menjadi hash. Hasil inilah yang disimpan ke database.
//    bcrypt membuat salt acak otomatis dan menyimpannya di dalam hash.
export function hashPassword(password) {
  return bcrypt.hash(password, COST)
}

// 3) Mengecek apakah sebuah nilai berbentuk hash bcrypt (bukan plaintext).
export function isHashed(value) {
  return typeof value === "string" && BCRYPT_FORMAT.test(value)
}

// 4) Memeriksa password saat login.
//    - Password TIDAK pernah dibandingkan langsung dengan nilai di database.
//    - Nilai di database harus berbentuk hash bcrypt, kalau tidak, login ditolak.
//    - Kalau akun tidak ada (storedHash kosong), tetap menjalankan bcrypt pada DUMMY_HASH
//      supaya waktu respons sama dan penyerang tidak bisa menebak email yang terdaftar.
export async function verifyPassword(password, storedHash) {
  if (typeof password !== "string") return false
  const storedIsHash = isHashed(storedHash)
  const match = await bcrypt.compare(password, storedIsHash ? storedHash : DUMMY_HASH)
  return storedIsHash && match
}