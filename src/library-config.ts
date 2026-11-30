// =====================================================
// SmartLib UNS — Konfigurasi layanan perpustakaan
//
// Satu sumber data untuk jam layanan, alamat, dan batas
// pengambilan. Dipakai oleh panel pengambilan buku dan footer,
// supaya angkanya tidak bisa berbeda antar halaman.
// Ubah HANYA di sini kalau jam layanan berubah.
// Samakan pickupWindowDays dengan PICKUP_WORKING_DAYS di server/pickups.js.
// =====================================================

export const LIBRARY = {
  name: "UPT Perpustakaan UNS",
  building: "Gedung Perpustakaan UNS",
  address: "Jl. Ir. Sutami No.36A, Surakarta",
  // Hari layanan: 1 = Senin ... 5 = Jumat (getDay()).
  openDays: [1, 2, 3, 4, 5],
  openTime: "08.00",
  closeTime: "15.30",
  // Batas pengambilan buku setelah permintaan dibuat (hari kerja).
  pickupWindowDays: 2,
  // Denda keterlambatan per hari (Rupiah).
  // Samakan dengan FINE_PER_DAY di server/admin-loans.js.
  finePerDay: 1000,
} as const

const DAY_NAMES = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"]

function toMinutes(time: string) {
  const [hours, minutes] = time.split(".").map(Number)
  return hours * 60 + minutes
}

// "Senin–Jumat · 08.00–15.30"
export function formatServiceHours() {
  const first = DAY_NAMES[LIBRARY.openDays[0]]
  const last = DAY_NAMES[LIBRARY.openDays[LIBRARY.openDays.length - 1]]
  return `${first}–${last} · ${LIBRARY.openTime}–${LIBRARY.closeTime}`
}

export type OpenStatus = {
  open: boolean
  // Label pendek untuk badge, mis. "Buka hari ini"
  badge: string
  // Kalimat lengkap untuk footer
  detail: string
}

export function getOpenStatus(now: Date = new Date()): OpenStatus {
  const isServiceDay = (LIBRARY.openDays as readonly number[]).includes(now.getDay())
  const minutes = now.getHours() * 60 + now.getMinutes()
  const opensAt = toMinutes(LIBRARY.openTime)
  const closesAt = toMinutes(LIBRARY.closeTime)

  if (isServiceDay && minutes >= opensAt && minutes < closesAt) {
    return {
      open: true,
      badge: "Buka hari ini",
      detail: `Buka hari ini hingga ${LIBRARY.closeTime}`,
    }
  }

  if (isServiceDay && minutes < opensAt) {
    return {
      open: false,
      badge: "Belum buka",
      detail: `Buka hari ini pukul ${LIBRARY.openTime}`,
    }
  }

  // Sudah tutup, atau hari libur layanan: cari hari buka berikutnya.
  const next = new Date(now)
  do {
    next.setDate(next.getDate() + 1)
  } while (!(LIBRARY.openDays as readonly number[]).includes(next.getDay()))

  const isTomorrow = next.getDate() === new Date(now.getTime() + 86400000).getDate()
  const nextLabel = isTomorrow ? "besok" : DAY_NAMES[next.getDay()]

  return {
    open: false,
    badge: isServiceDay ? "Sudah tutup" : "Tutup hari ini",
    detail: `Tutup · buka lagi ${nextLabel} pukul ${LIBRARY.openTime}`,
  }
}
