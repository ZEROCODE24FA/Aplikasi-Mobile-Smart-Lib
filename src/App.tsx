import { useEffect, useMemo, useRef, useState } from "react"
import {
  getDocument,
  GlobalWorkerOptions,
  type PDFDocumentProxy,
  type PDFPageProxy,
} from "pdfjs-dist"
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url"
import { CaptchaField, type CaptchaFieldHandle } from "./components/CaptchaField"
import { LIBRARY, formatServiceHours, getOpenStatus } from "./library-config"

GlobalWorkerOptions.workerSrc = pdfWorkerUrl

type IconName = "search" | "bell" | "arrow" | "chevron" | "bookmark" | "book" | "menu" | "close" | "sparkle" | "mail" | "lock" | "user" | "eye" | "phone" | "logout" | "card"

interface IconProps {
  name: IconName
  size?: number
}

function Icon({ name, size = 20 }: IconProps) {
  const paths: Record<IconName, React.ReactNode> = {
    search: (
      <>
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-4-4" />
      </>
    ),
    bell: (
      <>
        <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
        <path d="M10 21h4" />
      </>
    ),
    arrow: (
      <>
        <path d="M5 12h14" />
        <path d="m14 7 5 5-5 5" />
      </>
    ),
    chevron: <path d="m9 18 6-6-6-6" />,
    bookmark: <path d="M6 3h12v18l-6-4-6 4z" />,
    book: (
      <>
        <path d="M4 5a3 3 0 0 1 3-3h13v17H7a3 3 0 0 0-3 3z" />
        <path d="M4 5v17" />
      </>
    ),
    menu: (
      <>
        <path d="M4 7h16M4 12h16M4 17h16" />
      </>
    ),
    close: <path d="m6 6 12 12M18 6 6 18" />,
    sparkle: (
      <path d="m12 2 1.6 6.4L20 10l-6.4 1.6L12 18l-1.6-6.4L4 10l6.4-1.6z" />
    ),
    mail: (
      <>
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <path d="m3 7 9 6 9-6" />
      </>
    ),
    lock: (
      <>
        <rect x="4" y="10" width="16" height="11" rx="2" />
        <path d="M8 10V7a4 4 0 0 1 8 0v3" />
      </>
    ),
    user: (
      <>
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21a8 8 0 0 1 16 0" />
      </>
    ),
    eye: (
      <>
        <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12" />
        <circle cx="12" cy="12" r="2.5" />
      </>
    ),
    phone: (
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.79 19.79 0 0 1 2.12 4.2 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.12.96.36 1.9.7 2.8a2 2 0 0 1-.45 2.11L8.1 9.9a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.9.34 1.84.58 2.8.7A2 2 0 0 1 22 16.92z" />
    ),
    logout: (
      <>
        <path d="M10 5H5v14h5M14 16l4-4-4-4M8 12h10" />
      </>
    ),
    card: (
      <>
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <path d="M3 10h18M7 15h4" />
      </>
    ),
  }
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  )
}

const covers = [
  {
    title: "Perpustakaan\nTengah\nMalam",
    author: "Matt Haig",
    className: "cover-midnight",
    genre: "Fiksi",
    rating: "4.8",
    type: "Fisik",
    action: "Pesan buku",
  },
  {
    title: "Tindakan\nKreatif",
    author: "Rick Rubin",
    className: "cover-creative",
    genre: "Pengembangan Diri",
    rating: "4.7",
    type: "E-Book",
    action: "Baca E-Book",
  },
  {
    title: "Merajut\nRumput Manis",
    author: "Robin Wall Kimmerer",
    className: "cover-grass",
    genre: "Sejarah",
    rating: "4.6",
    type: "Fisik",
    action: "Pesan buku",
  },
  {
    title: "Separuh yang\nHilang",
    author: "Brit Bennett",
    className: "cover-vanish",
    genre: "Biografi",
    rating: "4.8",
    type: "E-Book",
    action: "Baca E-Book",
  },
  {
    title: "Esok,\ndan Esok,\ndan Esok",
    author: "Gabrielle Zevin",
    className: "cover-tomorrow",
    genre: "Novel Grafis",
    rating: "4.9",
    type: "Fisik",
    action: "Pesan buku",
  },
  {
    title: "Pride and\nPrejudice",
    author: "Jane Austen",
    className: "cover-pride",
    genre: "Fiksi",
    rating: "4.9",
    type: "E-Book",
    action: "Baca E-Book",
  },
]

type CatalogBook = {
  id: number
  title: string
  author: string
  className: string
  genre: string
  rating: string
  type: string
  action: string
  synopsis: string
  hasPdf: boolean
  stock?: number
  activeLoans?: number
  available?: number
}

type ApiCatalogBook = Omit<CatalogBook, "stock" | "activeLoans" | "available"> & {
  stock?: number | string | null
  activeLoans?: number | string | null
  available?: number | string | null
}

function toStockCount(value: number | string | null | undefined) {
  if (
    value === null ||
    value === undefined ||
    (typeof value === "string" && value.trim() === "")
  ) {
    return undefined
  }

  const count = Number(value)
  return Number.isInteger(count) && count >= 0 ? count : undefined
}

function mapCatalogBook(
  book: ApiCatalogBook,
  outOfStockPreviewId: number | null,
): CatalogBook {
  const stock = toStockCount(book.stock)
  const activeLoans = toStockCount(book.activeLoans)
  const available = toStockCount(book.available)
  const calculatedAvailable =
    available ??
    (stock !== undefined && activeLoans !== undefined
      ? Math.max(stock - activeLoans, 0)
      : stock === 0
        ? 0
        : undefined)

  if (
    stock !== undefined ||
    activeLoans !== undefined ||
    available !== undefined
  ) {
    return {
      ...book,
      stock,
      activeLoans,
      available: calculatedAvailable,
    }
  }

  if (book.type !== "Fisik") {
    return {
      ...book,
      stock,
      activeLoans,
      available: calculatedAvailable,
    }
  }

  const previewStock = 3
  return {
    ...book,
    stock: previewStock,
    activeLoans: undefined,
    available: book.id === outOfStockPreviewId ? 0 : previewStock,
  }
}

type MemberProfile = {
  id: number
  fullName: string
  email: string
  phone: string
  libraryCard: string
  memberSince: string | null
  stats: {
    activeLoans: number
    returnedLoans: number
  }
}

type MemberLoan = {
  id: number
  status: string
  code?: string | null
  pickupExpiresAt?: string | null
  returnedAt?: string | null
  fine?: {
    id: number
    amount: number | string
    status: "belum_bayar" | "lunas"
  } | null
  dueAt: string | null
  dueLabel: string
  isOverdue: boolean
  book: Pick<CatalogBook, "id" | "title" | "author" | "genre" | "type" | "className">
}

type AuthResponse = {
  token: string
}

const rupiah = (amount: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount)

function overdueDays(dueAt: string | null) {
  if (!dueAt) return 0
  const due = new Date(`${dueAt}T00:00:00`)
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  return Math.max(Math.round((today.getTime() - due.getTime()) / 86400000), 0)
}

function loanFine(loan: MemberLoan) {
  if (loan.fine) {
    return {
      amount: Number(loan.fine.amount),
      kind: loan.fine.status === "lunas" ? "paid" : "unpaid",
    } as const
  }
  if (loan.status === "dipinjam") {
    const days = overdueDays(loan.dueAt)
    if (days > 0) {
      return {
        amount: days * LIBRARY.finePerDay,
        kind: "estimate",
        days,
      } as const
    }
  }
  return null
}

function totalUnpaidFine(loans: MemberLoan[]) {
  return loans.reduce((sum, loan) => {
    const fine = loanFine(loan)
    return fine && fine.kind !== "paid" ? sum + fine.amount : sum
  }, 0)
}

function LoanFineLine({ loan }: { loan: MemberLoan }) {
  const fine = loanFine(loan)
  if (!fine) return null
  return (
    <div className={`loan-fine loan-fine-${fine.kind}`} role="status">
      <span>
        {fine.kind === "estimate"
          ? `Denda sementara · terlambat ${fine.days} hari`
          : fine.kind === "paid"
            ? "Denda"
            : "Denda belum dibayar"}
      </span>
      <strong>{rupiah(fine.amount)}</strong>
      {fine.kind === "paid" && <em>Lunas</em>}
    </div>
  )
}

function FineBanner({ loans }: { loans: MemberLoan[] }) {
  const total = totalUnpaidFine(loans)
  if (total <= 0) return null
  return (
    <p className="loan-fine-banner" role="status">
      Total denda yang belum dibayar: <strong>{rupiah(total)}</strong>.
      Pembayaran dilakukan langsung di perpustakaan; denda berjalan bertambah{" "}
      {rupiah(LIBRARY.finePerDay)} per hari sampai buku dikembalikan.
    </p>
  )
}

function BookCover({
  book,
  small = false,
}: {
  book: typeof covers[number]
  small?: boolean
}) {
  return (
    <div
      className={`book-cover ${book.className} ${small ? "small" : ""}`}
      aria-label={`${book.title.replace(/\n/g, " ")} oleh ${book.author}`}
    >
      <div className="cover-grain" />
      <span className="cover-author">{book.author}</span>
      <strong>
        {book.title.split("\n").map((line, i) => (
          <span key={i}>{line}</span>
        ))}
      </strong>
      <span className="cover-mark">SL</span>
    </div>
  )
}

function PdfPage({
  pdf,
  pageNumber,
  scrollContainer,
  aspectRatio,
  onError,
}: {
  pdf: PDFDocumentProxy
  pageNumber: number
  scrollContainer: HTMLDivElement
  aspectRatio: string
  onError: (message: string) => void
}) {
  const pageRef = useRef<HTMLDivElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const pageElement = pageRef.current
    const canvas = canvasRef.current
    if (!pageElement || !canvas) return

    let active = true
    let renderTask: ReturnType<PDFPageProxy["render"]> | undefined

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        observer.disconnect()

        void pdf
          .getPage(pageNumber)
          .then((page) => {
            if (!active) return
            const viewport = page.getViewport({ scale: 1 })
            const pixelRatio = Math.min(window.devicePixelRatio || 1, 2)
            canvas.width = Math.ceil(viewport.width * pixelRatio)
            canvas.height = Math.ceil(viewport.height * pixelRatio)
            canvas.style.width = "100%"
            canvas.style.height = "auto"
            const context = canvas.getContext("2d")
            if (!context) throw new Error("Canvas pembaca PDF tidak tersedia.")
            renderTask = page.render({
              canvas,
              canvasContext: context,
              viewport: page.getViewport({ scale: pixelRatio }),
            })
            return renderTask.promise
          })
          .catch((error: unknown) => {
            if (active) {
              onError(
                error instanceof Error
                  ? error.message
                  : "Halaman E-Book tidak dapat ditampilkan.",
              )
            }
          })
      },
      { root: scrollContainer, rootMargin: "800px 0px" },
    )

    observer.observe(pageElement)
    return () => {
      active = false
      observer.disconnect()
      renderTask?.cancel()
    }
  }, [onError, pageNumber, pdf, scrollContainer])

  return (
    <div
      className="ebook-pdf-page"
      ref={pageRef}
      style={{ aspectRatio }}
      aria-label={`Halaman ${pageNumber}`}
    >
      <canvas ref={canvasRef} />
    </div>
  )
}

function PdfDocumentReader({
  src,
  onComplete,
  onError,
}: {
  src: string
  onComplete: (totalPages?: number) => void
  onError: (message: string) => void
}) {
  const scrollContainer = useRef<HTMLDivElement | null>(null)
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null)
  const [pageRatios, setPageRatios] = useState<string[]>([])
  const [loadingError, setLoadingError] = useState("")
  const completed = useRef(false)

  useEffect(() => {
    let active = true
    const loadingTask = getDocument({ url: src })
    setPdf(null)
    setPageRatios([])
    setLoadingError("")

    void loadingTask.promise
      .then(async (document) => {
        const ratios = await Promise.all(
          Array.from({ length: document.numPages }, async (_, index) => {
            const page = await document.getPage(index + 1)
            const viewport = page.getViewport({ scale: 1 })
            return `${viewport.width} / ${viewport.height}`
          }),
        )
        if (active) {
          setPageRatios(ratios)
          setPdf(document)
        }
      })
      .catch((error: unknown) => {
        if (!active) return
        const message =
          error instanceof Error
            ? error.message
            : "PDF tidak dapat dibuka."
        setLoadingError(message)
        onError(message)
      })

    return () => {
      active = false
      void loadingTask.destroy()
    }
  }, [onError, src])

  function handleScroll() {
    const element = scrollContainer.current
    if (
      element &&
      !completed.current &&
      element.scrollHeight - element.scrollTop - element.clientHeight <= 48
    ) {
      completed.current = true
      onComplete(pdf?.numPages)
    }
  }

  if (loadingError) {
    return <p className="ebook-reader-status ebook-reader-error">{loadingError}</p>
  }

  return (
    <div
      className="ebook-reader-content"
      ref={scrollContainer}
      onScroll={handleScroll}
      onWheel={handleScroll}
    >
      {pdf ? (
        Array.from({ length: pdf.numPages }, (_, index) => (
          <PdfPage
            key={index + 1}
            pdf={pdf}
            pageNumber={index + 1}
            scrollContainer={scrollContainer.current!}
            aspectRatio={pageRatios[index] || "0.77 / 1"}
            onError={onError}
          />
        ))
      ) : (
        <p className="ebook-reader-status">Menyiapkan halaman E-Book...</p>
      )}
    </div>
  )
}

type View = "home" | "login" | "register" | "dashboard" | "loans"
type DashboardTab = "overview" | "shelf" | "profile" | "loans"
type FooterInfo = "accessibility" | "privacy" | "terms"

const footerInfoContent: Record<FooterInfo, { title: string; description: string }> = {
  accessibility: {
    title: "Aksesibilitas",
    description:
      "Gunakan Tab untuk berpindah antar kontrol, Enter atau Spasi untuk memilih, dan Escape untuk menutup dialog.",
  },
  privacy: {
    title: "Privasi",
    description:
      "SmartLib UNS menggunakan nama, alamat email, nomor telepon, dan kata sandi untuk membuat serta mengelola akun. Kata sandi disimpan dalam bentuk hash. Alamat email diverifikasi dengan kode OTP saat pendaftaran dan login; kode yang belum digunakan disimpan sementara dan kedaluwarsa dalam dua menit. Data akun, rak buku, dan riwayat pinjaman disimpan di server untuk menjalankan layanan; admin perpustakaan dapat mengakses data yang diperlukan untuk mengelola anggota, pinjaman, dan denda. Browser menyimpan token masuk dan daftar E-Book yang pernah dibaca, sedangkan buku yang disimpan ke rak akun tersimpan di server. Keluar dari akun menghapus token sesi; hapus data situs di browser untuk menghapus daftar bacaan lokal. Hindari menyimpan sesi di perangkat bersama.",
  },
  terms: {
    title: "Ketentuan",
    description:
      "Gunakan akun milik sendiri dan berikan data pendaftaran yang benar. Katalog menampilkan buku fisik dan E-Book; buku fisik dipinjam dan dikembalikan sesuai status serta tanggal jatuh tempo yang tercatat, dan keterlambatan dapat menimbulkan denda sesuai aturan perpustakaan. E-Book hanya dapat dibaca setelah masuk dan bila berkasnya tersedia. Fitur rak digunakan untuk menyimpan buku agar mudah ditemukan kembali. Dengan menggunakan aplikasi, kamu setuju untuk memakai layanan secara wajar dan mengikuti instruksi perpustakaan; ketersediaan buku dan fitur dapat berubah.",
  },
}

function AuthView({
  mode,
  onChange,
  onSuccess,
}: {
  mode: "login" | "register"
  onChange: (view: View) => void
  onSuccess: (auth: AuthResponse) => void
}) {
  const captchaRef = useRef<CaptchaFieldHandle | null>(null)
  const [captchaToken, setCaptchaToken] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [otpChallenge, setOtpChallenge] = useState<{
    challengeId: string
    email: string
  } | null>(null)
  const isRegister = mode === "register"
  const [lockSecondsLeft, setLockSecondsLeft] = useState(0)

  useEffect(() => {
    if (lockSecondsLeft <= 0) return
    const timer = window.setInterval(() => {
      setLockSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [lockSecondsLeft])

  function formatCountdown(seconds: number) {
    const mins = String(Math.floor(seconds / 60)).padStart(2, "0")
    const secs = String(seconds % 60).padStart(2, "0")
    return `${mins}:${secs}`
  }

  async function submitAuth(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!isRegister && lockSecondsLeft > 0) return
    setError("")

    if (!captchaToken) {
      setError("Silakan centang verifikasi reCAPTCHA terlebih dahulu.")
      return
    }

    setSubmitting(true)

    const formData = new FormData(event.currentTarget)
    const payload: Record<string, unknown> = {
      ...Object.fromEntries(formData.entries()),
      captchaToken,
    }

    try {
      const response = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      const result = await response.json()

      if (!response.ok) {
        captchaRef.current?.reset()
        if (
          typeof result?.retryAfterSeconds === "number" &&
          result.retryAfterSeconds > 0
        ) {
          setLockSecondsLeft(Math.ceil(result.retryAfterSeconds))
        }
        throw new Error(result.message || "Autentikasi gagal.")
      }

      captchaRef.current?.reset()
      setLockSecondsLeft(0)

      if (typeof result?.challengeId === "string") {
        setOtpChallenge({
          challengeId: result.challengeId,
          email: typeof payload.email === "string" ? payload.email : "",
        })
        return
      }

      if (typeof result?.token !== "string") {
        throw new Error("Respons autentikasi dari server tidak valid.")
      }

      onSuccess({ token: result.token })
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Tidak dapat menghubungi server.",
      )
    } finally {
      setSubmitting(false)
    }
  }

  async function submitOtp(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!otpChallenge) return

    setError("")
    setSubmitting(true)

    const formData = new FormData(event.currentTarget)

    try {
      const response = await fetch("/api/auth/login/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          challengeId: otpChallenge.challengeId,
          code: formData.get("code"),
        }),
      })
      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.message || "Verifikasi kode OTP gagal.")
      }

      if (typeof result?.token !== "string") {
        throw new Error("Respons autentikasi dari server tidak valid.")
      }

      onSuccess({ token: result.token })
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Tidak dapat menghubungi server.",
      )
    } finally {
      setSubmitting(false)
    }
  }

  const isOtpStep = otpChallenge !== null

  return (
    <main className="auth-page">
      <section className="auth-story">
        <div className="auth-story-copy">
          <p className="eyebrow light">
            <span /> PERPUSTAKAANMU, DI MANA SAJA
          </p>
          <h1>
            Dunia penuh cerita,
            <br />
            <em>tersimpan untukmu.</em>
          </h1>
          <p>
            Masuk untuk mengelola pinjaman, melanjutkan bacaan, dan menyimpan
            setiap penemuan baru.
          </p>
        </div>
        <div className="auth-book-stack">
          <div>
            <BookCover book={covers[2]} />
          </div>
          <div>
            <BookCover book={covers[3]} />
          </div>
        </div>
        <p className="auth-quote">
          “Perpustakaan bukanlah kemewahan, melainkan salah satu kebutuhan
          hidup.”
          <span>— Henry Ward Beecher</span>
        </p>
      </section>
      <section className="auth-panel">
        <button className="auth-back" onClick={() => onChange("home")}>
          ← Kembali ke perpustakaan
        </button>
        <div className="auth-form-wrap">
          <p className="eyebrow">
            <span />{" "}
            {isOtpStep
              ? "VERIFIKASI EMAIL"
              : isRegister
                ? "GABUNG SMARTLIB UNS"
                : "SELAMAT DATANG"}
          </p>
          <h2>
            {isOtpStep ? (
              <>
                Cek <em>emailmu.</em>
              </>
            ) : isRegister ? (
              <>
                Buat <em>akunmu.</em>
              </>
            ) : (
              <>
                Lanjutkan dari
                <br />
                yang <em>terakhir.</em>
              </>
            )}
          </h2>
          <p className="auth-subtitle">
            {isOtpStep
              ? `Masukkan kode 6 digit yang kami kirim ke ${otpChallenge.email}. Kode berlaku selama 2 menit. Jika belum terlihat, periksa folder Spam.`
              : isRegister
                ? "Daftar dengan email aktif. Kami akan mengirim kode untuk memverifikasi alamat emailmu."
                : "Masukkan data untuk mengakses perpustakaan pribadimu."}
          </p>
          {isOtpStep ? (
            <form className="auth-form" onSubmit={submitOtp}>
              <label>
                <span>Kode OTP</span>
                <div>
                  <Icon name="mail" size={17} />
                  <input
                    autoFocus
                    required
                    className="otp-code-input"
                    name="code"
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    autoComplete="one-time-code"
                    placeholder="000000"
                    aria-label="Kode OTP enam digit"
                  />
                </div>
              </label>
              {error && (
                <p className="auth-error" role="alert">
                  {error}
                </p>
              )}
              <button
                className="auth-submit"
                type="submit"
                disabled={submitting}
              >
                {submitting
                  ? "Memverifikasi..."
                  : isRegister
                    ? "Verifikasi & buat akun"
                    : "Verifikasi & masuk"}
                <Icon name="arrow" size={18} />
              </button>
              <p className="auth-switch">
                Email salah?{" "}
                <button
                  type="button"
                  onClick={() => {
                    setOtpChallenge(null)
                    setError("")
                  }}
                >
                  Kembali ke login
                </button>
              </p>
            </form>
          ) : (
            <form className="auth-form" onSubmit={submitAuth}>
              {isRegister && (
                <div className="auth-field-row">
                  <label>
                    <span>Nama depan</span>
                    <div>
                      <Icon name="user" size={17} />
                      <input
                        required
                        name="firstName"
                        placeholder="Alex"
                        autoComplete="given-name"
                      />
                    </div>
                  </label>
                  <label>
                    <span>Nama belakang</span>
                    <div>
                      <input
                        required
                        name="lastName"
                        placeholder="Morgan"
                        autoComplete="family-name"
                      />
                    </div>
                  </label>
                </div>
              )}
              <label>
                <span>Alamat email</span>
                <div>
                  <Icon name="mail" size={17} />
                  <input
                    required
                    type="email"
                    name="email"
                    placeholder="alex@example.com"
                    autoComplete="email"
                  />
                </div>
              </label>
              {isRegister && (
                <label>
                  <span>Nomor telepon</span>
                  <div>
                    <Icon name="phone" size={17} />
                    <input
                      required
                      type="tel"
                      name="phone"
                      placeholder="08xxxxxxxxxx"
                      autoComplete="tel"
                    />
                  </div>
                </label>
              )}
              <label>
                <span>Kata sandi</span>
                <div>
                  <Icon name="lock" size={17} />
                  <input
                    required
                    minLength={8}
                    name="password"
                    type={showPassword ? "text" : "password"}
                    placeholder={
                      isRegister ? "Minimal 8 karakter" : "Kata sandimu"
                    }
                    autoComplete={
                      isRegister ? "new-password" : "current-password"
                    }
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label="Tampilkan kata sandi"
                  >
                    <Icon name="eye" size={17} />
                  </button>
                </div>
              </label>
              <div className="auth-options">
                <label>
                  <input type="checkbox" />{" "}
                  {isRegister
                    ? "Saya menyetujui ketentuan perpustakaan"
                    : "Tetap masuk"}
                </label>
                {!isRegister && <button type="button">Lupa kata sandi?</button>}
              </div>
              <CaptchaField
                ref={captchaRef}
                onTokenChange={setCaptchaToken}
                className="auth-captcha"
              />
              {error && (
                <p className="auth-error" role="alert">
                  {error}
                </p>
              )}
              {!isRegister && lockSecondsLeft > 0 && (
                <p className="auth-error" role="status">
                  Akun dikunci sementara. Tunggu {formatCountdown(lockSecondsLeft)} untuk mencoba lagi.
                </p>
              )}
              <button
                className="auth-submit"
                type="submit"
                disabled={submitting || (!isRegister && lockSecondsLeft > 0)}
              >
                {submitting
                  ? "Memproses..."
                  : !isRegister && lockSecondsLeft > 0
                    ? `Tunggu ${formatCountdown(lockSecondsLeft)}`
                    : isRegister
                      ? "Kirim kode verifikasi"
                      : "Kirim kode ke email"}
                <Icon name="arrow" size={18} />
              </button>
            </form>
          )}
          {!isOtpStep && (
            <p className="auth-switch">
              {isRegister ? "Sudah menjadi anggota?" : "Baru di SmartLib UNS?"}{" "}
              <button
                onClick={() => onChange(isRegister ? "login" : "register")}
              >
                {isRegister ? "Masuk" : "Buat akun"}
              </button>
            </p>
          )}
        </div>
      </section>
    </main>
  )
}

function Dashboard({
  isSignedIn,
  profile,
  loans,
  savedBooks,
  readBookIds,
  initialTab,
  loading,
  error,
  onRetry,
  onNavigate,
  onSignOut,
  onOpenBook,
  onRemoveSaved,
}: {
  isSignedIn: boolean
  profile: MemberProfile | null
  loans: MemberLoan[]
  savedBooks: CatalogBook[]
  readBookIds: number[]
  initialTab: DashboardTab
  loading: boolean
  error: string
  onRetry: () => void
  onNavigate: (view: View) => void
  onSignOut: () => void
  onOpenBook: (book: CatalogBook) => void
  onRemoveSaved: (book: CatalogBook) => void
}) {
  const [activeTab, setActiveTab] = useState<DashboardTab>(initialTab)

  if (!isSignedIn) {
    return (
      <main className="dashboard-page guest-dashboard">
        <section className="guest-dashboard-content">
          <div className="guest-dashboard-hero">
            <div>
              <p className="eyebrow light">
                <span /> RUANG BACA PERSONALMU
              </p>
              <h1>
                Semua ceritamu,
                <br />
                <em>dalam satu rak.</em>
              </h1>
              <p>
                Masuk untuk melihat pinjaman, menyimpan buku favorit, dan
                melanjutkan bacaanmu. Belum punya akun? Daftar sebagai anggota
                SmartLib UNS.
              </p>
              <div className="guest-dashboard-actions">
                <button onClick={() => onNavigate("login")}>
                  Masuk ke akun <Icon name="arrow" size={17} />
                </button>
                <button onClick={() => onNavigate("register")}>
                  Buat akun baru
                </button>
              </div>
            </div>
            <div className="guest-dashboard-art" aria-hidden="true">
              <BookCover book={covers[2]} />
              <BookCover book={covers[1]} />
              <span>
                SMARTLIB
                <br />
                UNS
              </span>
            </div>
          </div>
          <div className="guest-dashboard-benefits">
            <article>
              <span>01</span>
              <Icon name="book" size={21} />
              <h2>Rak bacaanmu</h2>
              <p>Pantau buku yang sedang kamu baca dan progresnya.</p>
            </article>
            <article>
              <span>02</span>
              <Icon name="bell" size={21} />
              <h2>Info pinjaman</h2>
              <p>Lihat status peminjaman dan pengingat jatuh tempo.</p>
            </article>
            <article>
              <span>03</span>
              <Icon name="bookmark" size={21} />
              <h2>Koleksi tersimpan</h2>
              <p>Simpan judul menarik agar mudah ditemukan lagi.</p>
            </article>
          </div>
          <div className="guest-dashboard-footer">
            <span>Belum menemukan bacaanmu?</span>
            <button onClick={() => onNavigate("home")}>
              Jelajahi katalog <Icon name="arrow" size={16} />
            </button>
          </div>
        </section>
      </main>
    )
  }

  return (
    <main className="dashboard-page">
      <aside className="dashboard-sidebar">
        <div>
          <span className="sidebar-label">AKUN PERPUSTAKAAN</span>
          <nav>
            <button
              className={activeTab === "overview" ? "active" : ""}
              onClick={() => setActiveTab("overview")}
            >
              <Icon name="sparkle" size={17} /> Ringkasan
            </button>
            <button
              className={activeTab === "shelf" ? "active" : ""}
              onClick={() => setActiveTab("shelf")}
            >
              <Icon name="book" size={17} /> Rak saya
            </button>
            <button
              className={activeTab === "profile" ? "active" : ""}
              onClick={() => setActiveTab("profile")}
            >
              <Icon name="card" size={17} /> Info pengguna
            </button>
            <button
              className={activeTab === "loans" ? "active" : ""}
              onClick={() => setActiveTab("loans")}
            >
              <Icon name="book" size={17} /> Pinjaman & pesanan
            </button>
          </nav>
        </div>
        <button className="signout" onClick={onSignOut}>
          <Icon name="logout" size={17} /> Keluar
        </button>
      </aside>
      <section className="dashboard-content">
        {loading ? (
          <p className="dashboard-state">Memuat data akun...</p>
        ) : error ? (
          <div className="dashboard-state dashboard-state-error" role="alert">
            <p>{error}</p>
            <button onClick={onRetry}>Coba lagi</button>
          </div>
        ) : profile ? (
          <>
            <div className="dashboard-welcome">
              <div>
                <p className="eyebrow">
                  <span />{" "}
                  {new Intl.DateTimeFormat("id-ID", {
                    weekday: "long",
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  }).format(new Date())}
                </p>
                <h1>
                  Halo, <em>{profile.fullName.split(" ")[0]}.</em>
                </h1>
                <p>
                  {activeTab === "overview"
                    ? "Ringkasan aktivitas akun perpustakaanmu."
                    : activeTab === "shelf"
                      ? "Koleksi buku yang kamu simpan."
                      : activeTab === "profile"
                        ? "Informasi akun perpustakaanmu."
                        : "Riwayat pinjaman yang tercatat di akunmu."}
                </p>
              </div>
              {activeTab !== "profile" && (
                <button onClick={() => onNavigate("home")}>
                  Jelajahi katalog <Icon name="arrow" size={17} />
                </button>
              )}
            </div>

            {activeTab === "overview" && (
              <>
                <div className="dashboard-stats">
                  <article>
                    <span>PINJAMAN AKTIF</span>
                    <strong>{profile.stats.activeLoans}</strong>
                  </article>
                  <article>
                    <span>BUKU DI RAK</span>
                    <strong>{savedBooks.length}</strong>
                  </article>
                  <article>
                    <span>SUDAH DIKEMBALIKAN</span>
                    <strong>{profile.stats.returnedLoans}</strong>
                  </article>
                </div>
                <FineBanner loans={loans} />
                <section className="current-loans dashboard-panel">
                  <div className="widget-head">
                    <div>
                      <span>DATA DARI PERPUSTAKAAN</span>
                      <h2>Pinjaman aktif</h2>
                    </div>
                    <button onClick={() => setActiveTab("loans")}>
                      Lihat semua pinjaman →
                    </button>
                  </div>
                  <div className="loan-list">
                    {loans.filter((loan) => loan.status === "dipinjam")
                      .length ? (
                      loans
                        .filter((loan) => loan.status === "dipinjam")
                        .map((loan) => (
                          <article key={loan.id}>
                            <BookCover
                              book={{ ...covers[0], ...loan.book }}
                              small
                            />
                            <div className="loan-copy">
                              <span>{loan.book.type}</span>
                              <h3>{loan.book.title.replace(/\n/g, " ")}</h3>
                              <p>{loan.book.author}</p>
                              {readBookIds.includes(loan.book.id) && (
                                <span className="book-read-badge">
                                  Sudah dibaca
                                </span>
                              )}
                              <LoanFineLine loan={loan} />
                              <div className="progress-meta">
                                <span>
                                  {loan.dueAt
                                    ? `Jatuh tempo ${new Intl.DateTimeFormat(
                                      "id-ID",
                                    ).format(
                                      new Date(`${loan.dueAt}T00:00:00`),
                                    )}`
                                    : "Tanggal jatuh tempo belum tersedia"}
                                </span>
                                {loan.dueLabel && (
                                  <b
                                    className={loan.isOverdue ? "overdue" : ""}
                                  >
                                    {loan.dueLabel}
                                  </b>
                                )}
                              </div>
                            </div>
                          </article>
                        ))
                    ) : (
                      <p className="shelf-empty">
                        Tidak ada peminjaman aktif di akunmu.
                      </p>
                    )}
                  </div>
                </section>
              </>
            )}

            {activeTab === "shelf" && (
              <section className="current-loans dashboard-panel">
                <div className="widget-head">
                  <div>
                    <span>KOLEKSI TERSIMPAN</span>
                    <h2>Buku di rakmu</h2>
                  </div>
                  <button onClick={() => onNavigate("home")}>
                    Jelajahi katalog →
                  </button>
                </div>
                {savedBooks.length ? (
                  <div className="dashboard-saved-grid">
                    {savedBooks.map((book) => (
                      <article className="dashboard-saved-book" key={book.id}>
                        <button
                          className="dashboard-saved-cover"
                          onClick={() => onOpenBook(book)}
                          aria-label={`Buka ${book.title.replace(/\n/g, " ")}`}
                        >
                          <BookCover book={book} small />
                        </button>
                        <div>
                          <span>
                            {book.type === "E-Book"
                              ? book.hasPdf
                                ? "E-Book · Bisa dibaca online"
                                : "E-Book · PDF belum tersedia"
                              : book.type}
                          </span>
                          <h3>{book.title.replace(/\n/g, " ")}</h3>
                          <p>{book.author}</p>
                          {readBookIds.includes(book.id) && (
                            <span className="book-read-badge">
                              Sudah dibaca
                            </span>
                          )}
                          <button
                            className="dashboard-remove-book"
                            onClick={() => onRemoveSaved(book)}
                          >
                            Hapus dari rak
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                ) : (
                  <div className="dashboard-empty">
                    <p>Rakmu masih kosong. Simpan buku dari katalog.</p>
                    <button onClick={() => onNavigate("home")}>
                      Jelajahi katalog <Icon name="arrow" size={16} />
                    </button>
                  </div>
                )}
              </section>
            )}

            {activeTab === "profile" && (
              <section className="current-loans dashboard-panel account-panel">
                <div className="widget-head">
                  <div>
                    <span>ANGGOTA SMARTLIB UNS</span>
                    <h2>Info pengguna</h2>
                  </div>
                </div>
                <dl>
                  <div>
                    <dt>Nama lengkap</dt>
                    <dd>{profile.fullName}</dd>
                  </div>
                  <div>
                    <dt>Alamat email</dt>
                    <dd>{profile.email}</dd>
                  </div>
                  <div>
                    <dt>Nomor telepon</dt>
                    <dd>{profile.phone || "Belum diisi"}</dd>
                  </div>
                  <div>
                    <dt>Nomor kartu perpustakaan</dt>
                    <dd>{profile.libraryCard || "Belum terdaftar"}</dd>
                  </div>
                  <div>
                    <dt>Anggota sejak</dt>
                    <dd>
                      {profile.memberSince
                        ? new Intl.DateTimeFormat("id-ID", {
                          day: "numeric",
                          month: "long",
                          year: "numeric",
                        }).format(new Date(`${profile.memberSince}T00:00:00`))
                        : "Data belum tersedia"}
                    </dd>
                  </div>
                </dl>
              </section>
            )}

            {activeTab === "loans" && (
              <section className="current-loans dashboard-panel">
                <div className="widget-head">
                  <div>
                    <span>DATA DARI PERPUSTAKAAN</span>
                    <h2>Pinjaman & pesanan</h2>
                  </div>
                  <button onClick={() => setActiveTab("overview")}>
                    Kembali ke ringkasan →
                  </button>
                </div>
                <p className="loan-flow-note">
                  Permintaan pengambilan buku tampil di sini beserta kode
                  tokennya. Tunjukkan kode ke petugas saat mengambil buku;
                  setelah dikonfirmasi, statusnya berubah menjadi dipinjam.
                </p>
                <FineBanner loans={loans} />
                {loans.length ? (
                  <div className="loan-list">
                    {loans.map((loan) => (
                      <article key={loan.id}>
                        <BookCover
                          book={{ ...covers[0], ...loan.book }}
                          small
                        />
                        <div className="loan-copy">
                          <span>{loan.book.type}</span>
                          <h3>{loan.book.title.replace(/\n/g, " ")}</h3>
                          <p>{loan.book.author}</p>
                          {readBookIds.includes(loan.book.id) && (
                            <span className="book-read-badge">
                              Sudah dibaca
                            </span>
                          )}
                          {loan.status === "menunggu_pengambilan" && loan.code && (
                            <div className="loan-token" role="status">
                              <span>Kode pengambilan</span>
                              <strong>{loan.code}</strong>
                            </div>
                          )}
                          <LoanFineLine loan={loan} />
                          <div className="progress-meta">
                            <span>
                              {loan.status === "menunggu_pengambilan"
                                ? loan.pickupExpiresAt
                                  ? `Ambil sebelum ${new Intl.DateTimeFormat(
                                    "id-ID",
                                    { dateStyle: "long", timeStyle: "short" },
                                  ).format(new Date(loan.pickupExpiresAt))}`
                                  : "Menunggu diambil di perpustakaan"
                                : loan.status === "dikembalikan" && loan.returnedAt
                                  ? `Dikembalikan ${new Intl.DateTimeFormat(
                                    "id-ID",
                                  ).format(
                                    new Date(`${loan.returnedAt}T00:00:00`),
                                  )}`
                                  : loan.dueAt
                                    ? `Jatuh tempo ${new Intl.DateTimeFormat(
                                      "id-ID",
                                    ).format(
                                      new Date(`${loan.dueAt}T00:00:00`),
                                    )}`
                                    : "Tanggal jatuh tempo belum tersedia"}
                            </span>
                            <b
                              className={`loan-status ${loan.status === "menunggu_pengambilan"
                                ? "pending"
                                : loan.status === "dipinjam"
                                  ? "active"
                                  : "returned"
                                }`}
                            >
                              {loan.status === "menunggu_pengambilan"
                                ? "Menunggu diambil"
                                : loan.status === "dipinjam"
                                  ? loan.isOverdue
                                    ? "Terlambat"
                                    : "Dipinjam"
                                  : loan.status === "dikembalikan"
                                    ? "Dikembalikan"
                                    : loan.status}
                            </b>
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                ) : (
                  <div className="dashboard-empty">
                    <p>Belum ada pinjaman atau permintaan pengambilan di akunmu.</p>
                    <button onClick={() => onNavigate("home")}>
                      Jelajahi katalog <Icon name="arrow" size={16} />
                    </button>
                  </div>
                )}
              </section>
            )}
          </>
        ) : null}
      </section>
    </main>
  )
}

export default function App() {
  const [activeGenre, setActiveGenre] = useState("Semua")
  const [currentPage, setCurrentPage] = useState(1)
  const [digital, setDigital] = useState(false)
  const [query, setQuery] = useState("")
  const [searchHistory, setSearchHistory] = useState<string[]>(() => {
    const stored = localStorage.getItem("smartlib-search-history")
    if (!stored) return []

    try {
      const parsed: unknown = JSON.parse(stored)
      return Array.isArray(parsed)
        ? parsed.filter(
          (term): term is string =>
            typeof term === "string" && term.trim().length > 0,
        ).slice(0, 5)
        : []
    } catch (error) {
      console.error("Riwayat pencarian tersimpan tidak dapat dibaca.", error)
      return []
    }
  })
  const [saved, setSaved] = useState<number[]>([])
  const [pendingSaveId, setPendingSaveId] = useState<number | null>(null)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [toast, setToast] = useState("")
  const [view, setView] = useState<View>("home")
  const [footerInfo, setFooterInfo] = useState<FooterInfo | null>(null)
  const [authToken, setAuthToken] = useState(
    () =>
      localStorage.getItem("smartlib-token") ||
      sessionStorage.getItem("smartlib-token") ||
      "",
  )
  const signedIn = Boolean(authToken)
  const [profileOpen, setProfileOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [readNotificationIds, setReadNotificationIds] = useState<string[]>([])
  const [heroSlide, setHeroSlide] = useState(0)
  const [memberProfile, setMemberProfile] = useState<MemberProfile | null>(null)
  const [memberLoans, setMemberLoans] = useState<MemberLoan[]>([])
  const [dashboardLoading, setDashboardLoading] = useState(false)
  const [dashboardError, setDashboardError] = useState("")
  const [dashboardReloadKey, setDashboardReloadKey] = useState(0)
  const [savingBookIds, setSavingBookIds] = useState<number[]>([])
  const [books, setBooks] = useState<CatalogBook[]>([])
  const [booksLoading, setBooksLoading] = useState(true)
  const [booksError, setBooksError] = useState("")
  const [stockPreview, setStockPreview] = useState(false)
  const [selectedBook, setSelectedBook] = useState<CatalogBook | null>(null)
  const [coverPreview, setCoverPreview] = useState<CatalogBook | null>(null)
  const [pdfUrl, setPdfUrl] = useState("")
  const [pickupBookedId, setPickupBookedId] = useState<number | null>(null)
  const [pickupCode, setPickupCode] = useState("")
  const [pickupSubmitting, setPickupSubmitting] = useState(false)
  const [readBookIds, setReadBookIds] = useState<number[]>(() => {
    const stored = localStorage.getItem("smartlib-read-books")
    if (!stored) return []

    try {
      const parsed: unknown = JSON.parse(stored)
      return Array.isArray(parsed)
        ? parsed.filter(
          (id): id is number =>
            typeof id === "number" && Number.isSafeInteger(id) && id > 0,
        )
        : []
    } catch (error) {
      console.error("Status baca tersimpan tidak dapat dibaca.", error)
      return []
    }
  })
  const pdfRequest = useRef<AbortController | null>(null)
  const shelfStripRef = useRef<HTMLDivElement | null>(null)
  const [readerId] = useState<number | null>(() => {
    const value = new URLSearchParams(window.location.search).get("read")
    const id = Number(value)
    return Number.isSafeInteger(id) && id > 0 ? id : null
  })
  const [readerUrl, setReaderUrl] = useState("")
  const [readerLoading, setReaderLoading] = useState(false)
  const [readerError, setReaderError] = useState("")

  function markBookAsRead(bookId: number, totalPages?: number) {
    if (!readBookIds.includes(bookId)) {
      const nextReadBookIds = [...readBookIds, bookId]
      try {
        localStorage.setItem(
          "smartlib-read-books",
          JSON.stringify(nextReadBookIds),
        )
      } catch (error) {
        console.error("Status baca tidak dapat disimpan.", error)
        setToast("Status baca hanya tersimpan selama halaman ini terbuka.")
      }
      setReadBookIds(nextReadBookIds)
    }

    if (authToken) {
      void fetch(`/api/user/reading-progress/${bookId}`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${authToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          currentPage: totalPages ?? 1,
          ...(totalPages ? { totalPages } : {}),
          isCompleted: true,
        }),
      }).catch(() => {
        /* fallback lokal tetap tersimpan bila server gagal */
      })
    }
  }

  useEffect(() => {
    if (!selectedBook && !footerInfo && !coverPreview) return

    const scrollY = window.scrollY
    const body = document.body
    const root = document.documentElement
    const previousStyles = {
      position: body.style.position,
      top: body.style.top,
      width: body.style.width,
      overflow: body.style.overflow,
      scrollBehavior: root.style.scrollBehavior,
    }

    body.style.position = "fixed"
    body.style.top = `-${scrollY}px`
    body.style.width = "100%"
    body.style.overflow = "hidden"

    return () => {
      body.style.position = previousStyles.position
      body.style.top = previousStyles.top
      body.style.width = previousStyles.width
      body.style.overflow = previousStyles.overflow
      root.style.scrollBehavior = "auto"
      window.scrollTo(0, scrollY)
      root.style.scrollBehavior = previousStyles.scrollBehavior
    }
  }, [coverPreview, footerInfo, selectedBook])

  useEffect(() => {
    function syncReadBookIds(event: StorageEvent) {
      if (event.key !== "smartlib-read-books") return
      if (!event.newValue) {
        setReadBookIds([])
        return
      }

      try {
        const parsed: unknown = JSON.parse(event.newValue)
        if (Array.isArray(parsed)) {
          setReadBookIds(
            parsed.filter(
              (id): id is number =>
                typeof id === "number" && Number.isSafeInteger(id) && id > 0,
            ),
          )
        }
      } catch (error) {
        console.error("Status baca tersimpan tidak dapat dibaca.", error)
        setToast("Status baca dari tab lain tidak dapat dimuat.")
      }
    }

    window.addEventListener("storage", syncReadBookIds)
    return () => window.removeEventListener("storage", syncReadBookIds)
  }, [])

  useEffect(() => {
    return () => {
      if (pdfUrl) URL.revokeObjectURL(pdfUrl)
    }
  }, [pdfUrl])

  useEffect(() => {
    if (!selectedBook) return

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        if (coverPreview) {
          setCoverPreview(null)
        } else {
          closeBookDetails()
        }
      }
    }

    document.addEventListener("keydown", closeOnEscape)
    return () => document.removeEventListener("keydown", closeOnEscape)
  }, [coverPreview, selectedBook])

  useEffect(() => {
    if (!footerInfo) return

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setFooterInfo(null)
    }

    document.addEventListener("keydown", closeOnEscape)
    return () => document.removeEventListener("keydown", closeOnEscape)
  }, [footerInfo])

  useEffect(() => {
    let active = true

    async function loadBooks() {
      try {
        const response = await fetch("/api/books")
        const result = await response.json()

        if (!response.ok) {
          throw new Error(result.message || "Katalog tidak dapat dimuat.")
        }

        if (active) {
          const apiBooks = result.books as ApiCatalogBook[]
          const outOfStockPreviewId =
            apiBooks.find((book) => book.type === "Fisik")?.id ?? null
          setStockPreview(
            apiBooks.some(
              (book) =>
                book.type === "Fisik" &&
                toStockCount(book.available) === undefined &&
                toStockCount(book.stock) === undefined &&
                toStockCount(book.activeLoans) === undefined,
            ),
          )
          setBooks(
            apiBooks.map((book) =>
              mapCatalogBook(book, outOfStockPreviewId),
            ),
          )
        }
      } catch (requestError) {
        if (active) {
          setBooksError(
            requestError instanceof Error
              ? requestError.message
              : "Tidak dapat menghubungi server.",
          )
        }
      } finally {
        if (active) setBooksLoading(false)
      }
    }

    void loadBooks()
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    let active = true

    async function refreshStock() {
      try {
        const response = await fetch("/api/books")
        if (!response.ok) return
        const result = await response.json()
        if (!active) return

        const next = (result.books as ApiCatalogBook[]).map((book) =>
          mapCatalogBook(book, null),
        )
        setBooks(next)
        setSelectedBook((current) =>
          current ? (next.find((book) => book.id === current.id) ?? current) : current,
        )
      } catch {
        /* abaikan: katalog lama tetap tampil */
      }
    }

    const timer = window.setInterval(refreshStock, 30000)
    window.addEventListener("focus", refreshStock)

    return () => {
      active = false
      window.clearInterval(timer)
      window.removeEventListener("focus", refreshStock)
    }
  }, [])

  useEffect(() => {
    if (!readerId) return

    if (!authToken) {
      setReaderError("Silakan masuk untuk membaca E-Book.")
      setReaderLoading(false)
      return
    }

    const controller = new AbortController()
    setReaderLoading(true)
    setReaderError("")

    async function loadReader() {
      try {
        const response = await fetch(`/api/books/${readerId}/pdf`, {
          headers: { Authorization: `Bearer ${authToken}` },
          signal: controller.signal,
        })
        if (!response.ok) {
          const result = await response.json().catch(() => null)
          throw new Error(result?.message || "PDF tidak dapat dibuka.")
        }
        const blob = await response.blob()
        setReaderUrl(URL.createObjectURL(blob))
      } catch (error) {
        if (!(error instanceof DOMException && error.name === "AbortError")) {
          setReaderError(error instanceof Error ? error.message : "PDF tidak dapat dibuka.")
        }
      } finally {
        if (!controller.signal.aborted) setReaderLoading(false)
      }
    }

    void loadReader()
    return () => {
      controller.abort()
      setReaderUrl((current) => {
        if (current) URL.revokeObjectURL(current)
        return ""
      })
    }
  }, [readerId, authToken])

  useEffect(() => {
    if (!authToken) {
      setMemberProfile(null)
      setMemberLoans([])
      setSaved([])
      setReadBookIds([])
      setDashboardError("")
      setDashboardLoading(false)
      return
    }

    const controller = new AbortController()
    let active = true
    setDashboardLoading(true)
    setDashboardError("")

    async function loadMemberData() {
      try {
        const headers = { Authorization: `Bearer ${authToken}` }
        const responses = await Promise.all([
          fetch("/api/user/me", { headers, signal: controller.signal }),
          fetch("/api/user/loans", { headers, signal: controller.signal }),
          fetch("/api/user/saved-books", {
            headers,
            signal: controller.signal,
          }),
          fetch("/api/user/reading-progress", {
            headers,
            signal: controller.signal,
          }),
        ])
        const [profileResult, loansResult, savedResult, progressResult] =
          await Promise.all(responses.map((response) => response.json()))

        if (responses.some((response) => response.status === 401)) {
          localStorage.removeItem("smartlib-token")
          sessionStorage.removeItem("smartlib-token")
          localStorage.removeItem("smartlib-read-books")
          clearSearchHistory()
          setQuery("")
          setAuthToken("")
          throw new Error("Sesi login berakhir. Silakan masuk kembali.")
        }

        const failedResponseIndex = responses.findIndex(
          (response) => !response.ok,
        )
        if (failedResponseIndex >= 0) {
          const result = [
            profileResult,
            loansResult,
            savedResult,
            progressResult,
          ][failedResponseIndex]
          throw new Error(result.message || "Data akun tidak dapat dimuat.")
        }

        if (!active) return
        setMemberProfile(profileResult.user)
        setMemberLoans(loansResult.loans)
        setSaved(savedResult.books.map((book: CatalogBook) => book.id))
        if (Array.isArray(progressResult.readBookIds)) {
          setReadBookIds(progressResult.readBookIds)
          try {
            localStorage.setItem(
              "smartlib-read-books",
              JSON.stringify(progressResult.readBookIds),
            )
          } catch {
            /* abaikan bila localStorage penuh */
          }
        }
      } catch (requestError) {
        if (
          active &&
          !(
            requestError instanceof DOMException &&
            requestError.name === "AbortError"
          )
        ) {
          setDashboardError(
            requestError instanceof Error
              ? requestError.message
              : "Tidak dapat menghubungi server.",
          )
        }
      } finally {
        if (active) setDashboardLoading(false)
      }
    }

    void loadMemberData()
    return () => {
      active = false
      controller.abort()
    }
  }, [authToken, dashboardReloadKey])

  const filtered = useMemo(
    () =>
      books.filter((book) => {
        const genreMatch = activeGenre === "Semua" || book.genre === activeGenre
        const formatMatch = digital
          ? book.type === "E-Book" && book.hasPdf
          : true
        const term = query.trim().replace(/\s+/g, " ").toLowerCase()
        const searchMatch =
          !term ||
          `${book.title} ${book.author} ${book.genre}`
            .replace(/\s+/g, " ")
            .toLowerCase()
            .includes(term)
        return genreMatch && formatMatch && searchMatch
      }),
    [activeGenre, books, digital, query],
  )
  const genres = ["Semua", ...new Set(books.map((book) => book.genre).filter(Boolean))]
  const pageSize = 6
  const pageCount = Math.ceil(filtered.length / pageSize)
  const visibleBooks = filtered.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  )
  const savedBooks = books.filter((book) => saved.includes(book.id))

  function showSearchResults() {
    const term = query.trim().replace(/\s+/g, " ")
    if (term) {
      const nextHistory = [
        term,
        ...searchHistory.filter(
          (previousTerm) => previousTerm.toLowerCase() !== term.toLowerCase(),
        ),
      ].slice(0, 5)
      setSearchHistory(nextHistory)
      try {
        localStorage.setItem(
          "smartlib-search-history",
          JSON.stringify(nextHistory),
        )
      } catch (error) {
        console.error("Riwayat pencarian tidak dapat disimpan.", error)
        showToast("Riwayat pencarian hanya tersimpan selama halaman ini terbuka.")
      }
    }

    document
      .querySelector("#book-grid")
      ?.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  function clearSearchHistory() {
    setSearchHistory([])
    try {
      localStorage.removeItem("smartlib-search-history")
    } catch (error) {
      console.error("Riwayat pencarian tidak dapat dihapus.", error)
      showToast("Riwayat pencarian tidak dapat dihapus dari penyimpanan browser.")
    }
  }

  function searchFromHistory(term: string) {
    setQuery(term)
    setCurrentPage(1)
    document
      .querySelector("#book-grid")
      ?.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  function showToast(message: string) {
    setToast(message)
    window.setTimeout(() => setToast(""), 2800)
  }

  async function persistSavedBook(
    bookId: number,
    token: string,
    shouldSave: boolean,
  ) {
    setSavingBookIds((current) =>
      current.includes(bookId) ? current : [...current, bookId],
    )

    try {
      const response = await fetch(
        shouldSave
          ? "/api/user/saved-books"
          : `/api/user/saved-books/${bookId}`,
        {
          method: shouldSave ? "POST" : "DELETE",
          headers: {
            Authorization: `Bearer ${token}`,
            ...(shouldSave ? { "Content-Type": "application/json" } : {}),
          },
          ...(shouldSave ? { body: JSON.stringify({ bookId }) } : {}),
        },
      )
      const result = await response.json()
      if (!response.ok) {
        if (response.status === 401) {
          localStorage.removeItem("smartlib-token")
          sessionStorage.removeItem("smartlib-token")
          clearSearchHistory()
          setQuery("")
          setAuthToken("")
        }
        throw new Error(result.message || "Rak buku tidak dapat diperbarui.")
      }

      setSaved((current) =>
        shouldSave
          ? current.includes(bookId)
            ? current
            : [...current, bookId]
          : current.filter((id) => id !== bookId),
      )
      setDashboardReloadKey((current) => current + 1)
      showToast(shouldSave ? "Buku disimpan ke rak." : "Buku dihapus dari rak.")
    } catch (requestError) {
      showToast(
        requestError instanceof Error
          ? requestError.message
          : "Tidak dapat menghubungi server.",
      )
    } finally {
      setSavingBookIds((current) => current.filter((id) => id !== bookId))
    }
  }

  async function createPickupRequest(book: CatalogBook) {
    if (pickupSubmitting) return
    setPickupSubmitting(true)

    try {
      const response = await fetch("/api/user/pickup-requests", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${authToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ bookId: book.id }),
      })
      const result = await response.json().catch(() => ({}))

      if (!response.ok) {
        if (response.status === 401) {
          localStorage.removeItem("smartlib-token")
          sessionStorage.removeItem("smartlib-token")
          setAuthToken("")
        }
        throw new Error(result.message || "Permintaan tidak dapat dibuat.")
      }

      const nextStock = {
        stock: result.book.stock as number,
        activeLoans: result.book.activeLoans as number,
        available: result.book.available as number,
      }
      setBooks((current) =>
        current.map((item) =>
          item.id === book.id ? { ...item, ...nextStock } : item,
        ),
      )
      setSelectedBook((current) =>
        current && current.id === book.id ? { ...current, ...nextStock } : current,
      )
      setPickupCode(result.code)
      setPickupBookedId(book.id)
      setDashboardReloadKey((key) => key + 1)
    } catch (requestError) {
      showToast(
        requestError instanceof Error
          ? requestError.message
          : "Tidak dapat menghubungi server.",
      )
    } finally {
      setPickupSubmitting(false)
    }
  }

  function toggleSavedBook(book: CatalogBook) {
    if (!signedIn) {
      setPendingSaveId(book.id)
      closeBookDetails()
      setView("login")
      return
    }

    void persistSavedBook(book.id, authToken, !saved.includes(book.id))
  }

  function closeBookDetails() {
    pdfRequest.current?.abort()
    pdfRequest.current = null
    setSelectedBook(null)
    setCoverPreview(null)
    setPdfUrl("")
    setPickupBookedId(null)
    setPickupCode("")
  }

  function openBookDetails(book: CatalogBook) {
    pdfRequest.current?.abort()
    pdfRequest.current = null
    setSelectedBook(book)
    setPdfUrl("")
    setPickupBookedId(null)
  }

  if (readerId) {
    return (
      <main className="ebook-reader-page">
        <header className="ebook-reader-topbar">
          <strong>SmartLib UNS · E-Book</strong>
          {readBookIds.includes(readerId) && (
            <span className="book-read-badge">Sudah dibaca</span>
          )}
          <button
            type="button"
            onClick={() => {
              if (readerUrl) URL.revokeObjectURL(readerUrl)
              window.location.assign("/")
            }}
          >
            Kembali
          </button>
        </header>
        {readerLoading && <p className="ebook-reader-status">Memuat E-Book...</p>}
        {readerError && (
          <div className="ebook-reader-status ebook-reader-error">
            <p>{readerError}</p>
            <button type="button" onClick={() => window.location.assign("/")}>
              Kembali ke katalog
            </button>
          </div>
        )}
        {readerUrl && (
          <PdfDocumentReader
            src={readerUrl}
            onComplete={(totalPages) => markBookAsRead(readerId, totalPages)}
            onError={setReaderError}
          />
        )}
      </main>
    )
  }

  const memberInitials =
    memberProfile?.fullName
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || "")
      .join("") || "SL"
  const notificationIds = [
    ...(pickupBookedId === null ? [] : [`pickup-${pickupBookedId}`]),
    ...books.slice(0, 3).map((book) => `book-${book.id}`),
  ]
  const unreadNotificationCount = notificationIds.filter(
    (id) => !readNotificationIds.includes(id),
  ).length

  function markNotificationAsRead(id: string) {
    setReadNotificationIds((current) =>
      current.includes(id) ? current : [...current, id],
    )
  }

  function markAllNotificationsAsRead() {
    setReadNotificationIds((current) =>
      Array.from(new Set([...current, ...notificationIds])),
    )
  }

  return (
    <div className="page-shell">
      {toast && (
        <div className="toast">
          <span>✓</span>
          {toast}
        </div>
      )}
      {selectedBook && (
        <div className="book-dialog-backdrop" onClick={closeBookDetails}>
          <section
            className="book-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="book-dialog-title"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              className="book-dialog-close"
              onClick={closeBookDetails}
              aria-label="Tutup detail buku"
            >
              ×
            </button>
            <div className="book-dialog-heading">
              <button
                type="button"
                className="book-dialog-cover-button"
                onClick={() => setCoverPreview(selectedBook)}
                aria-label={`Perbesar sampul ${selectedBook.title.replace(/\n/g, " ")}`}
              >
                <BookCover book={selectedBook} small />
              </button>
              <div>
                <p className="eyebrow">
                  <span />{" "}
                  {selectedBook.type === "E-Book"
                    ? selectedBook.hasPdf
                      ? "E-BOOK · BISA DIBACA ONLINE"
                      : "E-BOOK · PDF BELUM TERSEDIA"
                    : selectedBook.type}
                </p>
                <h2 id="book-dialog-title">
                  {selectedBook.title.replace(/\n/g, " ")}
                </h2>
                <p>{selectedBook.author}</p>
                {readBookIds.includes(selectedBook.id) && (
                  <span className="book-read-badge">Sudah dibaca</span>
                )}
              </div>
            </div>
            <div className="book-dialog-content">
              <h3>Sinopsis</h3>
              <p>{selectedBook.synopsis || "Sinopsis buku belum tersedia."}</p>
              <button
                className={`book-dialog-save ${saved.includes(selectedBook.id) ? "saved" : ""
                  }`}
                onClick={() => toggleSavedBook(selectedBook)}
                disabled={savingBookIds.includes(selectedBook.id)}
              >
                <Icon name="bookmark" size={16} />
                {savingBookIds.includes(selectedBook.id)
                  ? "Menyimpan..."
                  : saved.includes(selectedBook.id)
                    ? "Hapus dari rak"
                    : signedIn
                      ? "Simpan ke rak saya"
                      : "Masuk untuk menyimpan ke rak"}
              </button>
              {selectedBook.type === "E-Book" ? (
                selectedBook.hasPdf ? (
                  signedIn ? (
                    <a
                      className="book-dialog-action"
                      href={`/?read=${selectedBook.id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => {
                        localStorage.setItem("smartlib-token", authToken)
                        sessionStorage.setItem("smartlib-token", authToken)
                      }}
                    >
                      Baca E-Book di tab baru
                      <Icon name="arrow" size={17} />
                    </a>
                  ) : (
                    <button
                      type="button"
                      className="book-dialog-action"
                      onClick={() => {
                        closeBookDetails()
                        setView("login")
                      }}
                    >
                      Masuk untuk membaca
                      <Icon name="arrow" size={17} />
                    </button>
                  )
                ) : (
                  <p className="book-dialog-note">
                    PDF E-Book ini belum tersedia di database.
                  </p>
                )
              ) : selectedBook.type === "Fisik" ? (
                selectedBook.available === 0 &&
                  pickupBookedId !== selectedBook.id ? (
                  <div className="pickup-card pickup-card-unavailable" role="status">
                    <span className="book-stock-status is-empty">
                      <i /> Stok habis
                    </span>
                    <h3>Buku sedang tidak tersedia untuk dipinjam</h3>
                    <p>
                      Semua eksemplar sedang dipinjam atau belum tersedia. Coba
                      kembali setelah stok diperbarui oleh perpustakaan.
                    </p>
                  </div>
                ) : selectedBook.available === undefined ? (
                  <div className="pickup-card pickup-card-stock-unknown" role="status">
                    <span className="book-stock-status is-unknown">
                      <i /> Ketersediaan belum diketahui
                    </span>
                    <h3>Data stok belum tersedia</h3>
                    <p>
                      Permintaan peminjaman belum bisa dibuat sampai jumlah
                      eksemplar yang tersedia tersambung dari data perpustakaan.
                    </p>
                  </div>
                ) : pickupBookedId === selectedBook.id ? (
                  <div className="pickup-confirmation" role="status">
                    <div className="pickup-confirmation-icon">✓</div>
                    <div>
                      <span>Permintaan pengambilan berhasil dibuat</span>
                      <h3>Buku siap diambil</h3>
                      <p>
                        Tunjukkan kartu anggota dan kode ini kepada petugas sirkulasi.
                      </p>
                      <p className="pickup-loan-note">
                        Permintaan pengambilan ini belum dihitung sebagai pinjaman
                        aktif. Data pinjaman mengikuti catatan akun perpustakaan.
                      </p>
                    </div>
                    <div className="pickup-code">
                      <strong>{pickupCode}</strong>
                      <small>KODE PENGAMBILAN</small>
                    </div>
                  </div>
                ) : (
                  <div className="pickup-card">
                    <div className="pickup-card-head">
                      <div>
                        <span>Lokasi pengambilan</span>
                        <h3>UPT Perpustakaan UNS</h3>
                      </div>
                      <span
                        className={`pickup-open ${getOpenStatus().open ? "" : "is-closed"
                          }`}
                      >
                        {getOpenStatus().badge}
                      </span>
                    </div>
                    <p className="pickup-address">
                      {LIBRARY.building}, {LIBRARY.address}
                    </p>
                    <div className="pickup-stock-status" role="status">
                      <span>Ketersediaan sekarang</span>
                      <strong>
                        {selectedBook.available} tersedia
                        {selectedBook.stock !== undefined
                          ? ` dari ${selectedBook.stock} eksemplar`
                          : ""}
                      </strong>
                    </div>
                    <div className="pickup-schedule">
                      <div>
                        <span>Hari & jam layanan</span>
                        <strong>{formatServiceHours()}</strong>
                      </div>
                      <div>
                        <span>Batas pengambilan</span>
                        <strong>{LIBRARY.pickupWindowDays} hari kerja</strong>
                      </div>
                    </div>
                    <div className="pickup-steps" aria-label="Langkah peminjaman">
                      <div><b>1</b><span>Pesan buku</span></div>
                      <i />
                      <div><b>2</b><span>Datang ke perpustakaan</span></div>
                      <i />
                      <div><b>3</b><span>Tunjukkan kartu anggota</span></div>
                    </div>
                    {signedIn ? (
                      <button
                        type="button"
                        className="book-dialog-action"
                        disabled={pickupSubmitting}
                        onClick={() => {
                          void createPickupRequest(selectedBook)
                        }}
                      >
                        {pickupSubmitting
                          ? "Membuat permintaan..."
                          : "Buat permintaan pengambilan"}
                        <Icon name="arrow" size={17} />
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="book-dialog-action"
                        onClick={() => {
                          closeBookDetails()
                          setView("login")
                        }}
                      >
                        Masuk untuk meminjam
                        <Icon name="arrow" size={17} />
                      </button>
                    )}
                  </div>
                )
              ) : (
                <p className="book-dialog-note">
                  Informasi baca untuk format ini belum tersedia.
                </p>
              )}
            </div>
          </section>
        </div>
      )}
      {coverPreview && (
        <div
          className="cover-preview-backdrop"
          onClick={() => setCoverPreview(null)}
        >
          <section
            className="cover-preview-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="cover-preview-title"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className="cover-preview-close"
              onClick={() => setCoverPreview(null)}
              aria-label="Tutup sampul buku"
            >
              ×
            </button>
            <BookCover book={coverPreview} />
            <h2 id="cover-preview-title">
              {coverPreview.title.replace(/\n/g, " ")}
            </h2>
            <p>{coverPreview.author}</p>
          </section>
        </div>
      )}
      {footerInfo && (
        <div
          className="footer-info-backdrop"
          onClick={() => setFooterInfo(null)}
        >
          <section
            className="footer-info-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="footer-info-title"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className="footer-info-close"
              onClick={() => setFooterInfo(null)}
              aria-label="Tutup informasi"
            >
              ×
            </button>
            <p className="eyebrow"><span /> SMARTLIB UNS</p>
            <h2 id="footer-info-title">{footerInfoContent[footerInfo].title}</h2>
            <p>{footerInfoContent[footerInfo].description}</p>
          </section>
        </div>
      )}
      <header className="site-header">
        <a
          href="#top"
          className="brand"
          aria-label="Beranda SmartLib UNS"
          onClick={() => setView("home")}
        >
          <span className="brand-symbol">S</span>
          <span>SmartLib UNS</span>
        </a>
        <nav
          id="primary-navigation"
          className={mobileOpen ? "nav-links open" : "nav-links"}
          aria-label="Navigasi utama"
        >
          <a
            href="#discover"
            onClick={() => {
              setView("home")
              setMobileOpen(false)
            }}
          >
            Jelajahi
          </a>
          <a
            href="#shelf"
            onClick={() => {
              setView("home")
              setMobileOpen(false)
            }}
          >
            Rak Saya
          </a>
          <a href="#footer" onClick={() => setMobileOpen(false)}>
            Lokasi
          </a>
        </nav>
        <label className="header-search">
          <Icon name="search" size={17} />
          <input
            value={query}
            onKeyDown={(event) => {
              if (event.key === "Enter") showSearchResults()
            }}
            onChange={(e) => {
              setQuery(e.target.value)
              setCurrentPage(1)
            }}
            placeholder="Cari buku, penulis, genre..."
            aria-label="Cari buku"
          />
          <kbd>⌘ K</kbd>
        </label>
        <div className="header-actions">
          <button
            className="icon-button notification"
            aria-label={`Buka pemberitahuan${unreadNotificationCount
              ? `, ${unreadNotificationCount} belum dibaca`
              : ""
              }`}
            aria-expanded={notificationsOpen}
            onClick={() => {
              setNotificationsOpen(!notificationsOpen)
              setProfileOpen(false)
              setMobileOpen(false)
            }}
          >
            <Icon name="bell" size={19} />
            {unreadNotificationCount > 0 && (
              <span>{unreadNotificationCount}</span>
            )}
          </button>
          {notificationsOpen && (
            <div className="notification-menu">
              <div className="notification-head">
                <div>
                  <span>PERPUSTAKAAN UNS</span>
                  <strong>Pemberitahuan</strong>
                </div>
                <button
                  type="button"
                  onClick={() => setNotificationsOpen(false)}
                  aria-label="Tutup pemberitahuan"
                >
                  ×
                </button>
              </div>
              <div className="notification-actions">
                <span>
                  {unreadNotificationCount
                    ? `${unreadNotificationCount} belum dibaca`
                    : "Semua sudah dibaca"}
                </span>
                <button
                  type="button"
                  onClick={markAllNotificationsAsRead}
                  disabled={unreadNotificationCount === 0}
                >
                  Tandai semua dibaca
                </button>
              </div>
              {pickupBookedId && (
                <button
                  className={`notification-item ${readNotificationIds.includes(`pickup-${pickupBookedId}`)
                    ? "read"
                    : ""
                    }`}
                  type="button"
                  onClick={() => {
                    markNotificationAsRead(`pickup-${pickupBookedId}`)
                    const bookedBook = books.find((book) => book.id === pickupBookedId)
                    if (bookedBook) openBookDetails(bookedBook)
                    setNotificationsOpen(false)
                  }}
                >
                  <b className="notification-icon pickup">✓</b>
                  <div>
                    <strong>Permintaan pengambilan dibuat</strong>
                    <p>Ambil buku sesuai kode pengambilan di perpustakaan.</p>
                    <small>
                      {readNotificationIds.includes(`pickup-${pickupBookedId}`)
                        ? "Sudah dibaca · Baru saja"
                        : "Baru saja"}
                    </small>
                  </div>
                </button>
              )}
              {books.slice(0, 3).map((book) => (
                <button
                  className={`notification-item ${readNotificationIds.includes(`book-${book.id}`)
                    ? "read"
                    : ""
                    }`}
                  type="button"
                  key={book.id}
                  onClick={() => {
                    markNotificationAsRead(`book-${book.id}`)
                    openBookDetails(book)
                    setNotificationsOpen(false)
                  }}
                  aria-label={`Buku baru: ${book.title.replace(/\n/g, " ")}. Klik untuk membaca pemberitahuan dan melihat detail buku.`}
                >
                  <b className="notification-icon">B</b>
                  <div>
                    <strong>Buku baru: {book.title.replace(/\n/g, " ")}</strong>
                    <p>{book.author} · Koleksi terbaru</p>
                    <small>
                      {readNotificationIds.includes(`book-${book.id}`)
                        ? "Sudah dibaca · Lihat detail buku"
                        : "Lihat detail buku"}
                    </small>
                  </div>
                </button>
              ))}
            </div>
          )}
          {!signedIn && (
            <button className="header-signin" onClick={() => setView("login")}>
              Masuk
            </button>
          )}
          <button
            className={signedIn ? "avatar signed-in" : "avatar"}
            aria-label="Buka profil"
            aria-expanded={signedIn ? profileOpen : undefined}
            onClick={() => {
              setNotificationsOpen(false)
              setMobileOpen(false)
              if (signedIn) {
                setProfileOpen(!profileOpen)
              } else {
                setView("dashboard")
              }
            }}
          >
            {signedIn ? memberInitials : <Icon name="user" size={16} />}
          </button>
          {signedIn && profileOpen && (
            <div className="profile-menu">
              <div className="profile-menu-user">
                <span>{memberInitials}</span>
                <div>
                  <strong>{memberProfile?.fullName || "Memuat akun..."}</strong>
                  <small>{memberProfile?.email || ""}</small>
                </div>
              </div>
              <button
                onClick={() => {
                  setView("dashboard")
                  setProfileOpen(false)
                }}
              >
                <Icon name="sparkle" size={16} />
                Dasbor
                <span>→</span>
              </button>
              <button
                onClick={() => {
                  setView("home")
                  setProfileOpen(false)
                  window.setTimeout(
                    () =>
                      document
                        .querySelector("#shelf")
                        ?.scrollIntoView({ behavior: "smooth" }),
                    0,
                  )
                }}
              >
                <Icon name="book" size={16} />
                Rak saya
              </button>
              <button
                className="profile-signout"
                onClick={() => {
                  localStorage.removeItem("smartlib-token")
                  sessionStorage.removeItem("smartlib-token")
                  localStorage.removeItem("smartlib-read-books")
                  clearSearchHistory()
                  setQuery("")
                  setAuthToken("")
                  setPendingSaveId(null)
                  setProfileOpen(false)
                  setView("home")
                }}
              >
                <Icon name="logout" size={16} />
                Keluar
              </button>
            </div>
          )}
          <button
            className="mobile-menu"
            onClick={() => {
              setMobileOpen(!mobileOpen)
              setNotificationsOpen(false)
              setProfileOpen(false)
            }}
            aria-label="Buka atau tutup menu"
            aria-expanded={mobileOpen}
            aria-controls="primary-navigation"
          >
            <Icon name={mobileOpen ? "close" : "menu"} />
          </button>
        </div>
      </header>

      {view === "login" || view === "register" ? (
        <AuthView
          mode={view}
          onChange={(nextView) => {
            if (nextView === "home") setPendingSaveId(null)
            setView(nextView)
          }}
          onSuccess={(auth) => {
            localStorage.setItem("smartlib-token", auth.token)
            sessionStorage.setItem("smartlib-token", auth.token)
            setAuthToken(auth.token)
            if (pendingSaveId !== null) {
              void persistSavedBook(pendingSaveId, auth.token, true)
              setPendingSaveId(null)
            }
            setView("dashboard")
          }}
        />
      ) : view === "dashboard" || view === "loans" ? (
        <Dashboard
          key={view}
          isSignedIn={signedIn}
          profile={memberProfile}
          loans={memberLoans}
          savedBooks={savedBooks}
          readBookIds={readBookIds}
          initialTab={view === "loans" ? "loans" : "overview"}
          loading={dashboardLoading}
          error={dashboardError}
          onRetry={() => setDashboardReloadKey((current) => current + 1)}
          onNavigate={setView}
          onOpenBook={openBookDetails}
          onRemoveSaved={(book) =>
            void persistSavedBook(book.id, authToken, false)
          }
          onSignOut={() => {
            localStorage.removeItem("smartlib-token")
            sessionStorage.removeItem("smartlib-token")
            localStorage.removeItem("smartlib-read-books")
            clearSearchHistory()
            setQuery("")
            setAuthToken("")
            setPendingSaveId(null)
            setView("home")
          }}
        />
      ) : (
        <>
          <main id="top">
            <section className="hero">
              <div className="hero-orb orb-one" />
              <div className="hero-orb orb-two" />
              <div className="hero-copy">
                <p className="eyebrow light">
                  <span /> PERPUSTAKAAN, HADIR LEBIH CERDAS
                </p>
                <h1>
                  Cerita hebat berikutnya
                  <br />
                  dimulai <em>di sini.</em>
                </h1>
                <p className="hero-intro">
                  Satu kartu perpustakaan. Dunia tanpa batas. Temukan bacaan
                  favorit berikutnya, dari rak kami hingga layarmu.
                </p>
                <div className="hero-actions">
                  <a className="button primary" href="#discover">
                    Jelajahi katalog <Icon name="arrow" size={18} />
                  </a>
                  <button
                    className="text-button"
                    onClick={() =>
                      document
                        .querySelector("#shelf")
                        ?.scrollIntoView({ behavior: "smooth" })
                    }
                  >
                    Lanjutkan membaca <Icon name="chevron" size={17} />
                  </button>
                </div>
                <a className="welcome-card" href="#discover">
                  <div className="welcome-icon">
                    <Icon name="sparkle" size={18} />
                  </div>
                  <div>
                    <span>REKOMENDASI SMARTLIB</span>
                    <strong>Temukan bacaan baru dari katalog kami</strong>
                  </div>
                  <span className="welcome-card-arrow" aria-hidden="true">
                    <Icon name="arrow" size={18} />
                  </span>
                </a>
              </div>
              {(() => {
                const heroBooks = books.length ? books : covers
                const slideIndex = heroSlide % heroBooks.length
                return (
                  <div className="hero-showcase" aria-label="Buku populer">
                    <span className="trend-label">
                      Populer minggu ini <b>{String(heroBooks.length).padStart(2, "0")}</b>
                    </span>
                    <div className="hero-covers">
                      <div className="hero-book hero-book-left">
                        <BookCover book={heroBooks[(slideIndex + 1) % heroBooks.length]} />
                      </div>
                      <div className="hero-book hero-book-center">
                        <BookCover book={heroBooks[slideIndex]} />
                      </div>
                      <div className="hero-book hero-book-right">
                        <BookCover
                          book={heroBooks[(slideIndex + 4) % heroBooks.length]}
                        />
                      </div>
                    </div>
                    <div className="carousel-meta">
                      <span>{String(slideIndex + 1).padStart(2, "0")}</span>
                      <div className="carousel-line">
                        <i />
                      </div>
                      <span>{String(heroBooks.length).padStart(2, "0")}</span>
                      <div className="carousel-buttons">
                        <button
                          aria-label="Buku sebelumnya"
                          onClick={() =>
                            setHeroSlide(
                              (slide) => (slide - 1 + heroBooks.length) % heroBooks.length,
                            )
                          }
                        >
                          ←
                        </button>
                        <button
                          aria-label="Buku berikutnya"
                          onClick={() =>
                            setHeroSlide((slide) => (slide + 1) % heroBooks.length)
                          }
                        >
                          →
                        </button>
                      </div>
                    </div>
                  </div>
                )
              })()}
              <div className="hero-index">
                SL
                <br />
                <span>2025</span>
              </div>
            </section>

            <section className="explorer" id="discover">
              <div className="section-heading">
                <div>
                  <p className="eyebrow">
                    <span /> PENJELAJAH CERDAS
                  </p>
                  <h2>
                    Temukan sesuatu
                    <br />
                    <em>yang istimewa.</em>
                  </h2>
                </div>
                <p>
                  Jelajahi koleksi buku dalam berbagai format, suasana, dan
                  bidang pengetahuan.
                </p>
              </div>
              <div className="search-matrix">
                <div className="matrix-search">
                  <Icon name="search" size={23} />
                  <input
                    value={query}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") showSearchResults()
                    }}
                    onChange={(e) => {
                      setQuery(e.target.value)
                      setCurrentPage(1)
                    }}
                    placeholder="Apa yang ingin kamu temukan?"
                    aria-label="Cari katalog"
                  />
                  <button onClick={showSearchResults}>
                    Cari <Icon name="arrow" size={17} />
                  </button>
                </div>
                {searchHistory.length > 0 && (
                  <div className="search-history" aria-label="Riwayat pencarian">
                    <span className="search-history-label">Pencarian terakhir</span>
                    <div className="search-history-list">
                      {searchHistory.map((term) => (
                        <button
                          key={term}
                          type="button"
                          className="search-history-item"
                          onClick={() => searchFromHistory(term)}
                        >
                          <Icon name="search" size={13} />
                          {term}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      className="search-history-clear"
                      onClick={clearSearchHistory}
                    >
                      Hapus riwayat
                    </button>
                  </div>
                )}
                <div className="filter-row">
                  <div className="format-switch">
                    <span className={!digital ? "active" : ""}>
                      <Icon name="book" size={16} /> Buku fisik terdekat
                    </span>
                    <button
                      className={digital ? "toggle on" : "toggle"}
                      onClick={() => {
                        setDigital(!digital)
                        setCurrentPage(1)
                      }}
                      aria-label="Ganti format digital"
                    >
                      <i />
                    </button>
                    <span className={digital ? "active" : ""}>
                      <Icon name="book" size={16} /> E-Book, baca online
                    </span>
                  </div>
                </div>
              </div>
            </section>

            <section className="curated" id="book-grid">
              <div className="curated-head">
                <div>
                  <p className="eyebrow">
                    <span /> PILIHAN UNTUKMU
                  </p>
                  <h2>
                    Cerita yang layak <em>dituntaskan.</em>
                  </h2>
                </div>
                <span className="catalog-total">{filtered.length} buku ditemukan</span>
              </div>
              {booksLoading ? (
                <p className="empty-state">Memuat katalog buku...</p>
              ) : booksError ? (
                <div className="empty-state" role="alert">
                  <h3>Katalog tidak dapat dimuat</h3>
                  <p>{booksError}</p>
                </div>
              ) : (
                <div className="catalog-layout">
                  <aside className="category-sidebar" aria-label="Kategori buku">
                    <p>KATEGORI</p>
                    <nav>
                      {genres.map((genre) => {
                        const count = books.filter(
                          (book) =>
                            (genre === "Semua" || book.genre === genre) &&
                            (!digital || (book.type === "E-Book" && book.hasPdf)),
                        ).length

                        return (
                          <button
                            key={genre}
                            className={activeGenre === genre ? "active" : ""}
                            onClick={() => {
                              setActiveGenre(genre)
                              setCurrentPage(1)
                            }}
                            aria-current={activeGenre === genre ? "true" : undefined}
                          >
                            <span>{genre}</span>
                            <small>{count}</small>
                          </button>
                        )
                      })}
                    </nav>
                  </aside>
                  <div className="catalog-results">
                    {filtered.length ? (
                      <>
                        <div className="catalog-summary">
                          Menampilkan {Math.min((currentPage - 1) * pageSize + 1, filtered.length)}–{Math.min(currentPage * pageSize, filtered.length)} dari {filtered.length} buku
                        </div>
                        {stockPreview && (
                          <p className="stock-preview-note">
                            Stok yang tampil adalah pratinjau sementara dan akan
                            mengikuti data backend setelah tersedia.
                          </p>
                        )}
                        <div
                          className="book-grid"
                          key={`${activeGenre}-${digital}-${currentPage}-${query}`}
                        >
                          {visibleBooks.map((book, index) => (
                            <article
                              className={`book-card book-card-${index + 1}`}
                              key={book.id}
                              role="button"
                              tabIndex={0}
                              aria-label={`Lihat detail ${book.title.replace(/\n/g, " ")} oleh ${book.author}`}
                              onClick={() => openBookDetails(book)}
                              onKeyDown={(event) => {
                                if (
                                  event.target === event.currentTarget &&
                                  (event.key === "Enter" || event.key === " ")
                                ) {
                                  event.preventDefault()
                                  openBookDetails(book)
                                }
                              }}
                            >
                              <div className="book-visual">
                                <div className={`book-glow ${book.className}`} />
                                <BookCover book={book} />
                                <button
                                  className={`save-button ${saved.includes(book.id) ? "saved" : ""
                                    }`}
                                  onClick={(event) => {
                                    event.stopPropagation()
                                    toggleSavedBook(book)
                                  }}
                                  disabled={savingBookIds.includes(book.id)}
                                  aria-label={
                                    saved.includes(book.id)
                                      ? "Hapus buku dari rak"
                                      : signedIn
                                        ? "Simpan buku ke rak"
                                        : "Masuk untuk menyimpan buku ke rak"
                                  }
                                >
                                  <Icon name="bookmark" size={17} />
                                </button>
                              </div>
                              <div className="book-info">
                                <div className="book-tags">
                                  <span>{book.genre}</span>
                                  <span>★ {book.rating}</span>
                                </div>
                                <h3>{book.title.replace(/\n/g, " ")}</h3>
                                <p>{book.author}</p>
                                <div className="book-action">
                                  {book.type === "Fisik" ? (
                                    <span
                                      className={`book-stock-status ${book.available === 0
                                        ? "is-empty"
                                        : book.available === undefined
                                          ? "is-unknown"
                                          : ""
                                        }`}
                                    >
                                      <i />
                                      {book.available === 0
                                        ? "Stok habis"
                                        : book.available === undefined
                                          ? "Stok belum tersambung"
                                          : `${book.available} tersedia`}
                                    </span>
                                  ) : (
                                    <span>
                                      <i /> {book.type} instan
                                    </span>
                                  )}
                                  <button
                                    onClick={(event) => {
                                      event.stopPropagation()
                                      openBookDetails(book)
                                    }}
                                  >
                                    Lihat detail <Icon name="arrow" size={15} />
                                  </button>
                                </div>
                              </div>
                            </article>
                          ))}
                        </div>
                        {pageCount > 1 && (
                          <nav className="catalog-pagination" aria-label="Halaman hasil katalog">
                            <button
                              onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
                              disabled={currentPage === 1}
                            >
                              Sebelumnya
                            </button>
                            <span>Halaman {currentPage} dari {pageCount}</span>
                            <button
                              onClick={() => setCurrentPage((page) => Math.min(pageCount, page + 1))}
                              disabled={currentPage === pageCount}
                            >
                              Berikutnya
                            </button>
                          </nav>
                        )}
                      </>
                    ) : (
                      <div className="empty-state">
                        <Icon name="search" size={28} />
                        <h3>Buku tidak ditemukan</h3>
                        <p>Coba genre lain atau hapus kata pencarian.</p>
                        <button
                          onClick={() => {
                            setQuery("")
                            setActiveGenre("Semua")
                            setDigital(false)
                            setCurrentPage(1)
                          }}
                        >
                          Atur ulang filter
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </section>

            <section className="shelf-section" id="shelf">
              <div className="shelf-header">
                <div>
                  <p className="eyebrow light">
                    <span /> RAK BUKUMU
                  </p>
                  <h2>Lanjutkan ceritamu.</h2>
                </div>
                <div className="shelf-stat">
                  <strong>{savedBooks.length}</strong>
                  <span>
                    BUKU
                    <br />
                    TERSIMPAN
                  </span>
                </div>
              </div>
              {savedBooks.length ? (
                <div className="shelf-strip" ref={shelfStripRef}>
                  {savedBooks.map((book) => (
                    <article
                      className="shelf-card"
                      key={book.id}
                      role="button"
                      tabIndex={0}
                      aria-label={`Lihat detail ${book.title.replace(/\n/g, " ")}`}
                      onClick={() => openBookDetails(book)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault()
                          openBookDetails(book)
                        }
                      }}
                    >
                      <BookCover book={book} small />
                      <div className="shelf-details">
                        <div className="shelf-top">
                          <span>
                            {book.type === "E-Book"
                              ? book.hasPdf
                                ? "E-Book · Online"
                                : "E-Book · PDF belum ada"
                              : book.type}
                          </span>
                          <span aria-hidden="true">•••</span>
                        </div>
                        <h3>{book.title.replace(/\n/g, " ")}</h3>
                        <p>{book.author}</p>
                        <div className="shelf-synopsis">{book.synopsis}</div>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="shelf-empty">
                  <p>
                    {signedIn
                      ? "Rakmu masih kosong. Simpan buku dari katalog untuk menemukannya lagi di sini."
                      : "Masuk dulu untuk menyimpan buku favoritmu di rak."}
                  </p>
                  <button
                    onClick={() =>
                      signedIn ? setView("home") : setView("login")
                    }
                  >
                    {signedIn ? "Jelajahi katalog" : "Masuk"}
                    <Icon name="arrow" size={16} />
                  </button>
                </div>
              )}
              <div className="shelf-bottom">
                <span>Geser untuk menjelajahi rak bukumu</span>
                <div>
                  <button
                    aria-label="Geser rak ke kiri"
                    onClick={() =>
                      shelfStripRef.current?.scrollBy({
                        left: -380,
                        behavior: "smooth",
                      })
                    }
                  >
                    ←
                  </button>
                  <button
                    aria-label="Geser rak ke kanan"
                    onClick={() =>
                      shelfStripRef.current?.scrollBy({
                        left: 380,
                        behavior: "smooth",
                      })
                    }
                  >
                    →
                  </button>
                </div>
              </div>
            </section>
          </main>

          <footer id="footer">
            <div className="footer-top">
              <div className="footer-brand">
                <a href="#top" className="brand">
                  <span className="brand-symbol">S</span>
                  <span>SmartLib UNS</span>
                </a>
                <p>
                  Perpustakaan digital untuk
                  <br />
                  insan yang terus belajar.
                </p>
              </div>
              <div className="footer-col">
                <h4>Kunjungi</h4>
                <p>
                  <strong>UPT Perpustakaan UNS</strong>
                  <br />
                  Jl. Ir. Sutami No. 36A
                  <br />
                  Surakarta, Jawa Tengah
                </p>
                <p className="open">
                  <i /> {getOpenStatus().detail}
                </p>
              </div>
              <div className="footer-col">
                <h4>Jelajahi</h4>
                <a href="#discover">Telusuri katalog</a>
                <a href="#shelf">Perpustakaan digital</a>
                <a
                  href="#discover"
                  onClick={(event) => {
                    event.preventDefault()
                    setDigital(true)
                    document
                      .querySelector("#discover")
                      ?.scrollIntoView({ behavior: "smooth" })
                  }}
                >
                  Riset & pembelajaran
                </a>
              </div>
              <div className="footer-col">
                <h4>Perpustakaanmu</h4>
                <button onClick={() => setView("dashboard")}>Akun saya</button>
                <button onClick={() => setView("loans")}>
                  Pinjaman & pesanan
                </button>
                <button onClick={() => setView("register")}>
                  Dapatkan kartu anggota
                </button>
              </div>
            </div>
            <div className="footer-bottom">
              <span>© 2025 SmartLib UNS</span>
              <div>
                <button type="button" onClick={() => setFooterInfo("accessibility")}>Aksesibilitas</button>
                <button type="button" onClick={() => setFooterInfo("privacy")}>Privasi</button>
                <button type="button" onClick={() => setFooterInfo("terms")}>Ketentuan</button>
              </div>
              <span>Dibuat untuk insan pembelajar</span>
            </div>
          </footer>
        </>
      )}
    </div>
  )
}