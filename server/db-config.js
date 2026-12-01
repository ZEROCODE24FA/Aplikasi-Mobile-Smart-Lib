// =====================================================
// SmartLib UNS — Konfigurasi koneksi MySQL (dipakai bersama)
//
// Dipakai oleh API (index.js), skrip setup database (setup-db.js)
// dan create-admin.js supaya semuanya terhubung dengan cara yang sama,
// baik ke MySQL lokal maupun ke database cloud seperti Aiven.
//
// Environment variable:
//   MYSQL_HOST, MYSQL_PORT, MYSQL_USER, MYSQL_PASSWORD, MYSQL_DATABASE
//   MYSQL_SSL_CA  → (disarankan untuk Aiven) isi CA certificate
//   MYSQL_SSL     → "true" untuk SSL tanpa verifikasi CA (kalau CA belum diisi)
//   MYSQL_CONNECTION_LIMIT → batas koneksi pool (default 10, di Vercel 3)
// =====================================================

const isVercel = Boolean(process.env.VERCEL)

// Aiven (dan banyak MySQL cloud) mewajibkan SSL.
// CA certificate di Vercel sering tersimpan satu baris dengan "\n" literal,
// jadi diubah kembali ke baris baru yang sebenarnya.
function buildSslConfig() {
  const ca = process.env.MYSQL_SSL_CA?.trim().replace(/\\n/g, "\n")

  if (ca) return { ca, rejectUnauthorized: true }
  if (process.env.MYSQL_SSL === "true") return { rejectUnauthorized: false }

  return undefined
}

export function getDbConfig(overrides = {}) {
  const ssl = buildSslConfig()

  return {
    host: process.env.MYSQL_HOST || "localhost",
    port: Number(process.env.MYSQL_PORT || 3306),
    database: process.env.MYSQL_DATABASE || "smartlib_uns",
    user: process.env.MYSQL_USER || "root",
    password: process.env.MYSQL_PASSWORD || "",
    ...(ssl ? { ssl } : {}),
    // Kembalikan kolom DATE sebagai string "YYYY-MM-DD" agar tidak bergeser
    // akibat konversi zona waktu antara MySQL, Node lokal (WIB), dan Vercel (UTC).
    dateStrings: ["DATE"],
    waitForConnections: true,
    // Setiap instance serverless Vercel membuat pool sendiri, jadi dibuat kecil
    // agar batas koneksi database cloud tidak cepat habis.
    connectionLimit: Number(
      process.env.MYSQL_CONNECTION_LIMIT || (isVercel ? 3 : 10),
    ),
    queueLimit: 0,
    connectTimeout: 15000,
    ...overrides,
  }
}
