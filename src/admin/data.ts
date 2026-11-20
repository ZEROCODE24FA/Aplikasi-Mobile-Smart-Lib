// =============================================================
// Lapisan data dashboard admin.
//
// SEKARANG: memakai DATA CONTOH di memori (hilang saat halaman di-refresh).
// NANTI: ganti isi 4 fungsi di bagian "API" dengan fetch ke backend,
// bentuk datanya (Book, Loan) tidak perlu berubah.
// =============================================================

export type BookFormat = "Fisik" | "Buku Elektronik" | "Buku Audio";

export const FORMATS: BookFormat[] = ["Fisik", "Buku Elektronik", "Buku Audio"];

export const GENRES = [
  "Fiksi",
  "Fiksi Ilmiah",
  "Sejarah",
  "Biografi",
  "Pengembangan Diri",
  "Novel Grafis",
  "Sains",
  "Teknologi",
];

// Nilai cover_class sama dengan yang dipakai tabel books di database.
export const COVERS: { value: string; label: string; css: string }[] = [
  { value: "cover-midnight", label: "Tengah malam", css: "linear-gradient(160deg,#1f3a8a,#0b1b4d)" },
  { value: "cover-creative", label: "Biru langit", css: "linear-gradient(160deg,#b9d6e8,#8fb8d3)" },
  { value: "cover-sea", label: "Laut senja", css: "linear-gradient(180deg,#e8a93f 0 45%,#d9594c 45% 62%,#2a2160 62%)" },
  { value: "cover-grass", label: "Rumput", css: "linear-gradient(160deg,#9bc37a,#4f8a4a)" },
  { value: "cover-vanish", label: "Mawar kusam", css: "linear-gradient(135deg,#c9798f,#9a5a86)" },
  { value: "cover-tomorrow", label: "Fajar", css: "linear-gradient(160deg,#f2c14e,#e07a3f)" },
];

export function coverCss(value: string): string {
  return COVERS.find((c) => c.value === value)?.css ?? COVERS[0].css;
}

export type Book = {
  id: number;
  title: string;
  author: string;
  genre: string;
  rating: number;
  format: BookFormat;
  coverClass: string;
};

export type NewBook = Omit<Book, "id">;

// Peminjaman yang BELUM dikembalikan.
export type Loan = {
  id: number;
  borrower: string;
  libraryCard: string;
  email: string;
  phone: string; // belum ada di tabel users, perlu kolom baru di backend
  bookTitle: string;
  borrowedAt: string; // YYYY-MM-DD
  dueAt: string; // YYYY-MM-DD
};

// ---------- Helper tanggal ----------
function startOfToday(): Date {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function parseDate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function isoOffset(days: number): string {
  const d = startOfToday();
  d.setDate(d.getDate() + days);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}

// Positif = terlambat berapa hari, 0 = jatuh tempo hari ini, negatif = sisa hari.
export function daysLate(dueAt: string): number {
  return Math.round(
    (startOfToday().getTime() - parseDate(dueAt).getTime()) / 86400000,
  );
}

export function formatDate(iso: string): string {
  return parseDate(iso).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function cleanTitle(title: string): string {
  return title.replace(/\n/g, " ");
}

export type LoanStatus = "late" | "today" | "soon" | "ok";

export function loanStatus(loan: Loan): { kind: LoanStatus; label: string } {
  const d = daysLate(loan.dueAt);
  if (d > 0) return { kind: "late", label: `Terlambat ${d} hari` };
  if (d === 0) return { kind: "today", label: "Jatuh tempo hari ini" };
  if (d >= -3) return { kind: "soon", label: `Sisa ${-d} hari` };
  return { kind: "ok", label: `Sisa ${-d} hari` };
}

// ---------- Data contoh ----------
let books: Book[] = [
  { id: 1, title: "Perpustakaan\nTengah\nMalam", author: "Matt Haig", genre: "Fiksi", rating: 4.8, format: "Fisik", coverClass: "cover-midnight" },
  { id: 2, title: "Tindakan\nKreatif", author: "Rick Rubin", genre: "Pengembangan Diri", rating: 4.7, format: "Buku Elektronik", coverClass: "cover-creative" },
  { id: 3, title: "Laut\nKetenangan", author: "Emily St. John Mandel", genre: "Fiksi Ilmiah", rating: 4.9, format: "Buku Audio", coverClass: "cover-sea" },
  { id: 4, title: "Merajut\nRumput Manis", author: "Robin Wall Kimmerer", genre: "Sejarah", rating: 4.6, format: "Fisik", coverClass: "cover-grass" },
  { id: 5, title: "Separuh yang\nHilang", author: "Brit Bennett", genre: "Biografi", rating: 4.8, format: "Buku Elektronik", coverClass: "cover-vanish" },
  { id: 6, title: "Esok,\ndan Esok,\ndan Esok", author: "Gabrielle Zevin", genre: "Novel Grafis", rating: 4.9, format: "Fisik", coverClass: "cover-tomorrow" },
];
let nextBookId = 7;

const loans: Loan[] = [
  { id: 1, borrower: "Rina Maharani", libraryCard: "UNS-2301001", email: "rina@contoh.ac.id", phone: "081200000001", bookTitle: "Perpustakaan Tengah Malam", borrowedAt: isoOffset(-24), dueAt: isoOffset(-10) },
  { id: 2, borrower: "Dimas Prakoso", libraryCard: "UNS-2301002", email: "dimas@contoh.ac.id", phone: "081200000002", bookTitle: "Merajut Rumput Manis", borrowedAt: isoOffset(-19), dueAt: isoOffset(-5) },
  { id: 3, borrower: "Salsabila Putri", libraryCard: "UNS-2301003", email: "salsa@contoh.ac.id", phone: "081200000003", bookTitle: "Esok, dan Esok, dan Esok", borrowedAt: isoOffset(-16), dueAt: isoOffset(-2) },
  { id: 4, borrower: "Kevin Aditya", libraryCard: "UNS-2301004", email: "kevin@contoh.ac.id", phone: "081200000004", bookTitle: "Tindakan Kreatif", borrowedAt: isoOffset(-14), dueAt: isoOffset(0) },
  { id: 5, borrower: "Nadia Safitri", libraryCard: "UNS-2301005", email: "nadia@contoh.ac.id", phone: "081200000005", bookTitle: "Separuh yang Hilang", borrowedAt: isoOffset(-12), dueAt: isoOffset(2) },
  { id: 6, borrower: "Fajar Nugroho", libraryCard: "UNS-2301006", email: "fajar@contoh.ac.id", phone: "081200000006", bookTitle: "Laut Ketenangan", borrowedAt: isoOffset(-8), dueAt: isoOffset(6) },
  { id: 7, borrower: "Putri Anggraini", libraryCard: "UNS-2301007", email: "putri@contoh.ac.id", phone: "081200000007", bookTitle: "Perpustakaan Tengah Malam", borrowedAt: isoOffset(-3), dueAt: isoOffset(11) },
  { id: 8, borrower: "Rizky Ramadhan", libraryCard: "UNS-2301008", email: "rizky@contoh.ac.id", phone: "081200000008", bookTitle: "Merajut Rumput Manis", borrowedAt: isoOffset(-1), dueAt: isoOffset(13) },
];

const wait = (ms = 250) => new Promise((r) => setTimeout(r, ms));

// ---------- API (ganti isinya dengan fetch ke backend) ----------
export async function listBooks(): Promise<Book[]> {
  await wait();
  return books.map((b) => ({ ...b }));
}

export async function createBook(input: NewBook): Promise<Book> {
  await wait();
  const book: Book = { id: nextBookId++, ...input };
  books = [...books, book];
  return { ...book };
}

export async function removeBook(id: number): Promise<void> {
  await wait();
  books = books.filter((b) => b.id !== id);
}

export async function listLoans(): Promise<Loan[]> {
  await wait();
  return loans.map((l) => ({ ...l }));
}

// ---------- Pesan pengingat untuk peminjam terlambat ----------
export function reminderMessage(loan: Loan): string {
  const d = daysLate(loan.dueAt);
  return (
    `Halo ${loan.borrower}, ini pengingat dari Perpustakaan SmartLib UNS. ` +
    `Buku "${loan.bookTitle}" seharusnya dikembalikan pada ${formatDate(loan.dueAt)}` +
    (d > 0 ? ` dan sudah terlambat ${d} hari. ` : ". ") +
    `Mohon segera dikembalikan ke perpustakaan. Terima kasih.`
  );
}

export function whatsappLink(loan: Loan): string {
  const digits = loan.phone.replace(/\D/g, "").replace(/^0/, "62");
  return `https://wa.me/${digits}?text=${encodeURIComponent(reminderMessage(loan))}`;
}

export function mailLink(loan: Loan): string {
  const subject = encodeURIComponent("Pengingat pengembalian buku — SmartLib UNS");
  return `mailto:${loan.email}?subject=${subject}&body=${encodeURIComponent(reminderMessage(loan))}`;
}
