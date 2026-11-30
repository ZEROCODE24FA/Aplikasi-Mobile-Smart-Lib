// =====================================================
// SmartLib UNS — Helper permintaan pengambilan buku fisik
//
// Alur: anggota membuat permintaan → status 'menunggu_pengambilan'
//       (stok langsung ter-booking) → anggota datang ke perpustakaan
//       → admin konfirmasi → status 'dipinjam'.
// Kalau tidak diambil sampai batas waktu → 'kedaluwarsa'
// dan stok otomatis tersedia lagi.
// =====================================================

// Batas pengambilan dalam hari kerja (Senin–Jumat).
// Samakan dengan LIBRARY.pickupWindowDays di src/library-config.ts.
export const PICKUP_WORKING_DAYS = 2

// Status yang mengurangi stok tersedia.
export const HOLDING_STATUSES_SQL = "('dipinjam', 'menunggu_pengambilan')"

export function pickupCode(loanId) {
  return `SL-${String(loanId).padStart(4, "0")}`
}

// Tanggal batas pengambilan: akhir hari kerja ke-N, dilewati Sabtu & Minggu.
export function pickupDeadline(from = new Date(), workingDays = PICKUP_WORKING_DAYS) {
  const date = new Date(from)
  let remaining = workingDays
  while (remaining > 0) {
    date.setDate(date.getDate() + 1)
    const day = date.getDay() // 0 = Minggu, 6 = Sabtu
    if (day !== 0 && day !== 6) remaining -= 1
  }
  date.setHours(23, 59, 59, 0)
  return date
}

// Format DATETIME lokal untuk MySQL: "YYYY-MM-DD HH:mm:ss"
export function toSqlDateTime(date) {
  const p = (n) => String(n).padStart(2, "0")
  return (
    `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())} ` +
    `${p(date.getHours())}:${p(date.getMinutes())}:${p(date.getSeconds())}`
  )
}

// Permintaan yang lewat batas otomatis kedaluwarsa → stok kembali.
export async function expireStalePickups(db) {
  await db.query(
    `UPDATE loans
        SET status = 'kedaluwarsa'
      WHERE status = 'menunggu_pengambilan'
        AND pickup_expires_at IS NOT NULL
        AND pickup_expires_at < ?`,
    [toSqlDateTime(new Date())],
  )
}
