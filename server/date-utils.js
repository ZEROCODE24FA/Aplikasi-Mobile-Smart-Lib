// =====================================================
// SmartLib UNS — Helper Tanggal (WIB / Asia/Jakarta)
//
// Dipakai bersama oleh semua rute API agar perhitungan tanggal
// hari ini, jatuh tempo, dan denda konsisten baik di komputer
// lokal maupun di server cloud (Vercel yang zona waktunya UTC).
// =====================================================

export const LIBRARY_TIMEZONE = "Asia/Jakarta"

const jakartaDateFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: LIBRARY_TIMEZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
})

function formatDateInJakarta(date) {
  const parts = jakartaDateFormatter.formatToParts(date)
  const year = parts.find((p) => p.type === "year")?.value
  const month = parts.find((p) => p.type === "month")?.value
  const day = parts.find((p) => p.type === "day")?.value
  return `${year}-${month}-${day}`
}

/** Mengembalikan tanggal hari ini di WIB sebagai "YYYY-MM-DD". */
export function todayString() {
  return formatDateInJakarta(new Date())
}

/** Mengonversi kolom DATE/TIMESTAMP MySQL ke string "YYYY-MM-DD". */
export function toDateString(value) {
  if (!value) return null
  if (typeof value === "string") return value.slice(0, 10)
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return null
    return formatDateInJakarta(value)
  }
  return String(value).slice(0, 10)
}

/** Menambah N hari ke string tanggal "YYYY-MM-DD" tanpa pergeseran zona waktu. */
export function addDays(dateStr, days) {
  const [y, m, d] = dateStr.split("-").map(Number)
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10)
}

/** Menghitung selisih hari (dateA - dateB) dalam hari kalender penuh. */
export function daysDiff(dateA, dateB) {
  const [ya, ma, da] = dateA.split("-").map(Number)
  const [yb, mb, db] = dateB.split("-").map(Number)
  const utcA = Date.UTC(ya, ma - 1, da)
  const utcB = Date.UTC(yb, mb - 1, db)
  return Math.round((utcA - utcB) / 86400000)
}
