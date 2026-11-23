
import { getToken, clearToken } from "./auth";

// =====================================================
// SMARTLIB UNS — ADMIN DATA
// Seluruh data diambil dari Backend API
// =====================================================

export type BookFormat =
  | "Fisik"
  | "Buku Elektronik"
  | "Buku Audio";

export const FORMATS: BookFormat[] = [
  "Fisik",
  "Buku Elektronik",
  "Buku Audio",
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
  "cover-blue",
  "cover-green",
  "cover-purple",
  "cover-orange",
  "cover-red",
  "cover-dark",
];

export function coverCss(coverClass: string): string {
  return coverClass || "cover-blue";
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

  const first = await adminFetch<
    PaginatedResponse<T> & Record<string, T[]>
  >(`${endpoint}?page=1&limit=${limit}`);

  const result = first[collectionKey] || [];
  const totalPages = Math.max(
    1,
    first.pagination?.totalPages || 1
  );

  for (let page = 2; page <= totalPages; page++) {
    const response = await adminFetch<
      PaginatedResponse<T> & Record<string, T[]>
    >(`${endpoint}?page=${page}&limit=${limit}`);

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

export async function removeBook(id: number): Promise<void> {
  await adminFetch<{ message: string }>(
    `/api/admin/books/${id}`,
    {
      method: "DELETE",
    }
  );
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
  const late = daysLate(dueAt);

  if (late > 0) return "terlambat";

  const due = parseDate(dueAt);
  const today = startOfToday();

  const daysRemaining = Math.ceil(
    (due.getTime() - today.getTime()) /
      (1000 * 60 * 60 * 24)
  );

  if (daysRemaining <= 3) return "segera";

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
