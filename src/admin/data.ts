
import { getToken, clearToken } from "./auth";
import { LIBRARY } from "../library-config";

// =====================================================
// SMARTLIB UNS — ADMIN DATA
// Seluruh data diambil dari Backend API
// =====================================================

export type BookFormat =
  | "Fisik"
  | "Buku Elektronik";

export const FORMATS: BookFormat[] = [
  "Fisik",
  "Buku Elektronik",
];

export const GENRES = [
  "Fiksi",
  "Non-Fiksi",
  "Teknologi",
  "Pendidikan",
  "Sejarah",
  "Sains",
  "Sastra",
  "Lainnya",
];

export const COVERS = [
  { value: "cover-blue", label: "Biru", css: "linear-gradient(145deg, #5ca9e8, #174c8d)" },
  { value: "cover-green", label: "Hijau", css: "linear-gradient(145deg, #72b889, #205b46)" },
  { value: "cover-purple", label: "Ungu", css: "linear-gradient(145deg, #aa82d2, #51326e)" },
  { value: "cover-orange", label: "Oranye", css: "linear-gradient(145deg, #f3b05f, #bc542e)" },
  { value: "cover-red", label: "Merah", css: "linear-gradient(145deg, #e78282, #9f2939)" },
  { value: "cover-dark", label: "Gelap", css: "linear-gradient(145deg, #687184, #202638)" },
] as const;

const COVER_BACKGROUNDS: Record<string, string> = {
  ...Object.fromEntries(COVERS.map(({ value, css }) => [value, css])),
  "cover-midnight": "radial-gradient(circle at 55% 45%, #705682 0 18%, transparent 19%), linear-gradient(145deg, #2e345d, #11152e 65%)",
  "cover-creative": "linear-gradient(120deg, transparent 42%, rgba(0, 0, 0, .08) 43% 44%, transparent 45%), #fff",
  "cover-grass": "repeating-linear-gradient(70deg, transparent 0 12px, rgba(255, 255, 255, .04) 13px 14px), linear-gradient(145deg, #3d765f, #153e38)",
  "cover-vanish": "linear-gradient(60deg, transparent 47%, #5e3478 48% 51%, transparent 52%), linear-gradient(140deg, #ec8579 0 50%, #f4b291 51%)",
  "cover-tomorrow": "radial-gradient(circle at 50% 72%, #e95542 0 17%, transparent 18%), linear-gradient(#85b9c4 0 45%, #efc6aa 46%)",
  "cover-pride": "url('/pride-and-prejudice-cover.png') center / cover no-repeat",
};

export function coverCss(coverClass: string): string {
  return COVER_BACKGROUNDS[coverClass] || COVERS[0].css;
}

export type Book = {
  id: number;
  title: string;
  author: string;
  genre: string;
  rating: number;
  format: BookFormat;
  coverClass: string;
  stock?: number;
  synopsis?: string;
  hasPdf?: boolean;
  activeLoans?: number;
  available?: number;
};

export type NewBook = Omit<Book, "id">;

export type Loan = {
  id: number;
  userId?: number;
  bookId?: number;
  adminId?: number;
  status?: string;
  borrower: string;
  libraryCard: string;
  email: string;
  phone: string;
  bookTitle: string;
  borrowedAt: string;
  dueAt: string;
  returnedAt?: string | null;
  adminName?: string;
  fine?: number;
};

export type AdminUser = {
  id: number;
  fullName: string;
  email: string;
  libraryCard: string;
  phone: string;
  activeLoans: number;
  createdAt: string;
};

type Pagination = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

type PaginatedResponse<T> = {
  pagination: Pagination;
  [key: string]: unknown;
};

// =====================================================
// API HELPER
// =====================================================

export async function adminFetch<T>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getToken();

  if (!token) {
    throw new Error(
      "Sesi admin tidak ditemukan. Silakan login kembali."
    );
  }

  const headers = new Headers(options.headers);
  headers.set("Authorization", `Bearer ${token}`);

  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  let response: Response;

  try {
    response = await fetch(url, {
      ...options,
      headers,
    });
  } catch {
    throw new Error(
      "Tidak dapat terhubung ke server. Periksa koneksi backend."
    );
  }

  let data: any = {};

  try {
    data = await response.json();
  } catch {
    data = {};
  }

  if (response.status === 401 || response.status === 403) {
    clearToken();
    throw new Error(
      data.message || "Sesi admin tidak valid. Silakan login kembali."
    );
  }

  if (!response.ok) {
    throw new Error(
      data.message || `Permintaan gagal (${response.status}).`
    );
  }

  return data as T;
}

// =====================================================
// HELPER PAGINATION
// =====================================================

async function fetchAllPages<T>(
  endpoint: string,
  collectionKey: string
): Promise<T[]> {
  const limit = 50;
  // Endpoint yang sudah punya query (mis. ?status=dipinjam) memakai "&".
  const joiner = endpoint.includes("?") ? "&" : "?";

  const first = await adminFetch<
    PaginatedResponse<T> & Record<string, T[]>
  >(`${endpoint}${joiner}page=1&limit=${limit}`);

  const result = first[collectionKey] || [];
  const totalPages = Math.max(
    1,
    first.pagination?.totalPages || 1
  );

  for (let page = 2; page <= totalPages; page++) {
    const response = await adminFetch<
      PaginatedResponse<T> & Record<string, T[]>
    >(`${endpoint}${joiner}page=${page}&limit=${limit}`);

    result.push(...(response[collectionKey] || []));
  }

  return result;
}

// =====================================================
// BOOKS
// =====================================================

type ApiBook = Omit<Book, "format"> & {
  format: string;
};

function mapBook(book: ApiBook): Book {
  return {
    ...book,
    format:
      book.format === "E-Book" ||
      book.format === "Buku Elektronik"
        ? "Buku Elektronik"
        : (book.format as BookFormat),
  };
}

export async function listBooks(): Promise<Book[]> {
  const books = await fetchAllPages<ApiBook>(
    "/api/admin/books",
    "books"
  );

  return books.map(mapBook);
}

export async function createBook(input: NewBook): Promise<Book> {
  const payload = {
    title: input.title.trim(),
    author: input.author.trim(),
    genre: input.genre,
    rating: input.rating,
    format: input.format,
    coverClass: input.coverClass,
    stock: input.stock ?? 1,
    synopsis: input.synopsis ?? "",
  };

  const response = await adminFetch<{ book: ApiBook }>(
    "/api/admin/books",
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );

  return mapBook(response.book);
}

// Tambah / kurangi stok buku fisik (delta positif atau negatif).
export async function adjustBookStock(
  id: number,
  delta: number
): Promise<{ stock: number; activeLoans: number; available: number }> {
  const response = await adminFetch<{
    book: { stock: number; activeLoans: number; available: number };
  }>(`/api/admin/books/${id}/stock`, {
    method: "PATCH",
    body: JSON.stringify({ delta }),
  });

  return response.book;
}

export async function removeBook(id: number): Promise<void> {
  await adminFetch<{ message: string }>(
    `/api/admin/books/${id}`,
    {
      method: "DELETE",
    }
  );
}

export async function uploadBookPdf(
  id: number,
  file: File
): Promise<{ bookId: number; hasPdf: boolean; sizeBytes: number }> {
  return adminFetch<{ bookId: number; hasPdf: boolean; sizeBytes: number }>(
    `/api/admin/books/${id}/pdf`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/pdf" },
      body: file,
    }
  );
}

export async function removeBookPdf(id: number): Promise<void> {
  await adminFetch(`/api/admin/books/${id}/pdf`, { method: "DELETE" });
}

export type AdminDashboardStats = {
  totalBooks: number;
  totalUsers: number;
  activeLoans: number;
  pendingPickups: number;
  overdueLoans: number;
  unpaidFines: number;
  totalUnpaidAmount: number;
};

export async function getDashboardStats(): Promise<AdminDashboardStats> {
  return adminFetch<AdminDashboardStats>("/api/admin/dashboard");
}

// =====================================================
// LOANS
// =====================================================

type ApiLoan = {
  id: number;
  userId: number;
  bookId: number;
  adminId: number;
  status: string;
  borrower: string;
  libraryCard: string;
  email: string;
  phone?: string | null;
  bookTitle: string;
  adminName?: string;
  borrowedAt: string;
  dueAt: string;
  returnedAt?: string | null;
  fine?: number;
};

function mapLoan(loan: ApiLoan): Loan {
  return {
    ...loan,
    phone: loan.phone || "",
    borrowedAt: loan.borrowedAt,
    dueAt: loan.dueAt,
  };
}

// Permintaan pengambilan dari anggota yang belum diproses petugas.
export type PickupRequest = {
  id: number;
  borrower: string;
  libraryCard: string;
  bookTitle: string;
  pickupCode: string;
  pickupExpiresAt: string | null;
};

export async function listPickupRequests(): Promise<PickupRequest[]> {
  return fetchAllPages<PickupRequest>(
    "/api/admin/loans?status=menunggu_pengambilan",
    "loans"
  );
}

// Petugas mengonfirmasi buku sudah diambil → status jadi "dipinjam".
export async function confirmPickup(id: number): Promise<void> {
  await adminFetch(`/api/admin/loans/${id}/pickup`, { method: "PUT" });
}

export type ReturnResult = {
  message: string;
  fine?: { id: number; amount: number; daysLate: number; status: string };
};

// Petugas memproses pengembalian. Server menghitung denda otomatis
// (Rp 1.000 x hari terlambat) dan menyimpannya ke tabel denda.
export async function returnLoan(id: number): Promise<ReturnResult> {
  const result = await adminFetch<ReturnResult>(
    `/api/admin/loans/${id}/return`,
    { method: "PUT", body: JSON.stringify({}) }
  );
  // Memberi tahu komponen lain (mis. badge Terlambat di sidebar).
  window.dispatchEvent(new Event("smartlib:loans-changed"));
  return result;
}

export const formatRupiah = (amount: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);

// Perkiraan denda berjalan untuk buku yang belum dikembalikan.
export function estimateFine(dueAt: string): number {
  return daysLate(dueAt) * LIBRARY.finePerDay;
}

export async function listLoans(): Promise<Loan[]> {
  const loans = await fetchAllPages<ApiLoan>(
    "/api/admin/loans?status=dipinjam",
    "loans"
  );

  return loans.map(mapLoan);
}

// =====================================================
// USERS — MANAJEMEN PENGGUNA
// =====================================================

export async function listUsers(
  search = "",
  page = 1,
  limit = 10
): Promise<{
  users: AdminUser[];
  pagination: Pagination;
}> {
  const params = new URLSearchParams({
    search,
    page: String(page),
    limit: String(limit),
  });

  return adminFetch<{
    users: AdminUser[];
    pagination: Pagination;
  }>(`/api/admin/users?${params.toString()}`);
}

// =====================================================
// DATE HELPERS
// =====================================================

export function startOfToday(): Date {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return today;
}

export function parseDate(value: string): Date {
  if (!value) return new Date(NaN);

  const [year, month, day] = value.split("-").map(Number);

  return new Date(year, month - 1, day);
}

export function daysLate(dueAt: string): number {
  const due = parseDate(dueAt);
  if (Number.isNaN(due.getTime())) return 0;

  const today = startOfToday();
  const difference = today.getTime() - due.getTime();

  return Math.max(
    0,
    Math.floor(difference / (1000 * 60 * 60 * 24))
  );
}

export function daysUntil(dueAt: string): number {
  const due = parseDate(dueAt);
  if (Number.isNaN(due.getTime())) return Number.POSITIVE_INFINITY;

  return Math.ceil(
    (due.getTime() - startOfToday().getTime()) / (1000 * 60 * 60 * 24)
  );
}

export function formatDate(value: string): string {
  const date = parseDate(value);

  if (Number.isNaN(date.getTime())) return "-";

  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function cleanTitle(title: string): string {
  return title.replace(/\n/g, " ").trim();
}

// =====================================================
// LOAN STATUS
// =====================================================

export type LoanStatus = "terlambat" | "segera" | "aman";

export function loanStatus(dueAt: string): LoanStatus {
  const remaining = daysUntil(dueAt);

  if (remaining < 0) return "terlambat";

  if (remaining <= 3) return "segera";

  return "aman";
}

// =====================================================
// REMINDER HELPERS
// =====================================================

export function reminderMessage(loan: Loan): string {
  const late = daysLate(loan.dueAt);

  return `Halo ${loan.borrower}, kami dari Perpustakaan SmartLib UNS ingin mengingatkan bahwa buku "${loan.bookTitle}" ${
    late > 0
      ? `telah terlambat ${late} hari`
      : `memiliki batas pengembalian pada ${formatDate(loan.dueAt)}`
  }. Mohon segera mengembalikan buku tersebut. Terima kasih.`;
}

export function whatsappLink(loan: Loan): string {
  const phone = loan.phone.replace(/\D/g, "");
  const normalizedPhone = phone.startsWith("0")
    ? `62${phone.slice(1)}`
    : phone;

  return `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(
    reminderMessage(loan)
  )}`;
}

export function mailLink(loan: Loan): string {
  const subject = "Pengingat Pengembalian Buku SmartLib UNS";

  return `mailto:${loan.email}?subject=${encodeURIComponent(
    subject
  )}&body=${encodeURIComponent(reminderMessage(loan))}`;
}
