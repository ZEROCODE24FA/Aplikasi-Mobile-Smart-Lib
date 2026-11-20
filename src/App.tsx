import { useEffect, useMemo, useRef, useState } from "react"

type IconName = "search" | "bell" | "arrow" | "chevron" | "bookmark" | "headphones" | "book" | "menu" | "close" | "sparkle" | "chat" | "instagram" | "facebook" | "mail" | "lock" | "user" | "eye" | "phone" | "logout"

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
    headphones: (
      <>
        <path d="M4 14v-2a8 8 0 0 1 16 0v2" />
        <path d="M4 14h3v6H5a1 1 0 0 1-1-1zM20 14h-3v6h2a1 1 0 0 0 1-1z" />
      </>
    ),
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
    chat: (
      <path d="M21 15a4 4 0 0 1-4 4H8l-5 3V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4z" />
    ),
    instagram: (
      <>
        <rect x="3" y="3" width="18" height="18" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17.5" cy="6.5" r=".5" fill="currentColor" />
      </>
    ),
    facebook: (
      <path d="M14 8h3V4h-3c-3 0-5 2-5 5v3H6v4h3v6h4v-6h3l1-4h-4V9c0-.7.3-1 1-1z" />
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
    title: "Laut\nKetenangan",
    author: "Emily St. John Mandel",
    className: "cover-sea",
    genre: "Fiksi Ilmiah",
    rating: "4.9",
    type: "Buku Audio",
    action: "Dengarkan",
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
}

type AuthResponse = {
  token: string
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

type View = "home" | "login" | "register" | "dashboard"

function AuthView({
  mode,
  onChange,
  onSuccess,
}: {
  mode: "login" | "register"
  onChange: (view: View) => void
  onSuccess: (auth: AuthResponse) => void
}) {
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const isRegister = mode === "register"

  async function submitAuth(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError("")
    setSubmitting(true)

    const formData = new FormData(event.currentTarget)
    const payload = Object.fromEntries(formData.entries())

    try {
      const response = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.message || "Autentikasi gagal.")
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
            <BookCover book={covers[4]} />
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
            <span /> {isRegister ? "GABUNG SMARTLIB UNS" : "SELAMAT DATANG"}
          </p>
          <h2>
            {isRegister ? (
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
            {isRegister
              ? "Akun perpustakaan gratismu siap hanya dalam satu menit."
              : "Masukkan data untuk mengakses perpustakaan pribadimu."}
          </p>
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
                  minLength={6}
                  name="password"
                  type={showPassword ? "text" : "password"}
                  placeholder={
                    isRegister ? "Minimal 6 karakter" : "Kata sandimu"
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
            {error && (
              <p className="auth-error" role="alert">
                {error}
              </p>
            )}
            <button className="auth-submit" type="submit" disabled={submitting}>
              {submitting
                ? "Memproses..."
                : isRegister
                  ? "Buat akun saya"
                  : "Masuk ke SmartLib UNS"}
              <Icon name="arrow" size={18} />
            </button>
          </form>
          <p className="auth-switch">
            {isRegister ? "Sudah menjadi anggota?" : "Baru di SmartLib UNS?"}{" "}
            <button onClick={() => onChange(isRegister ? "login" : "register")}>
              {isRegister ? "Masuk" : "Buat akun"}
            </button>
          </p>
        </div>
      </section>
    </main>
  )
}

function Dashboard({
  isSignedIn,
  savedBooks,
  onNavigate,
  onSignOut,
}: {
  isSignedIn: boolean
  savedBooks: CatalogBook[]
  onNavigate: (view: View) => void
  onSignOut: () => void
}) {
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
              <span>SMARTLIB<br />UNS</span>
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
              className="active"
              onClick={() =>
                document
                  .querySelector("#dashboard-overview")
                  ?.scrollIntoView({ behavior: "smooth" })
              }
            >
              <Icon name="sparkle" size={17} /> Ringkasan
            </button>
            <button
              onClick={() =>
                document
                  .querySelector("#dashboard-shelf")
                  ?.scrollIntoView({ behavior: "smooth" })
              }
            >
              <Icon name="book" size={17} /> Rak saya
            </button>
            <button
              onClick={() =>
                document
                  .querySelector("#member-card")
                  ?.scrollIntoView({ behavior: "smooth" })
              }
            >
              <Icon name="card" size={17} /> Info pengguna
            </button>
          </nav>
        </div>
        <button className="signout" onClick={onSignOut}>
          <Icon name="logout" size={17} /> Keluar
        </button>
      </aside>
      <section className="dashboard-content" id="dashboard-overview">
        <div className="dashboard-welcome">
          <div>
            <p className="eyebrow">
              <span /> SENIN, 21 OKTOBER
            </p>
            <h1>
              Selamat siang, <em>Alex.</em>
            </h1>
            <p>Berikut aktivitas di rak bukumu hari ini.</p>
          </div>
          <button onClick={() => onNavigate("home")}>
            Jelajahi katalog <Icon name="arrow" size={17} />
          </button>
        </div>
        <div className="dashboard-stats">
          <article>
            <span>PINJAMAN AKTIF</span>
            <strong>03</strong>
            <p>1 segera jatuh tempo</p>
          </article>
          <article>
            <span>BUKU DIPESAN</span>
            <strong>02</strong>
            <p>Siap diambil</p>
          </article>
          <article>
            <span>BUKU DIBACA</span>
            <strong>18</strong>
            <p>+3 bulan ini</p>
          </article>
          <article className="member-card" id="member-card">
            <div>
              <span>ANGGOTA SMARTLIB UNS</span>
              <b>SL</b>
            </div>
            <strong>Alex Morgan</strong>
            <p>•••• 4821 · Anggota sejak 2018</p>
          </article>
        </div>
        <div className="dashboard-grid">
          <section className="current-loans" id="dashboard-shelf">
            <div className="widget-head">
              <div>
                <span>KOLEKSI TERSIMPAN</span>
                <h2>Buku di rakmu.</h2>
              </div>
              <button onClick={() => onNavigate("home")}>Jelajahi katalog →</button>
            </div>
            <div className="loan-list">
              {savedBooks.length ? (
                savedBooks.map((book) => (
                  <article key={book.id}>
                    <BookCover book={book} small />
                    <div className="loan-copy">
                      <span>{book.type}</span>
                      <h3>{book.title.replace(/\n/g, " ")}</h3>
                      <p>{book.author}</p>
                    </div>
                  </article>
                ))
              ) : (
                <p className="shelf-empty">
                  Rakmu masih kosong. Simpan buku dari katalog untuk
                  menemukannya lagi di sini.
                </p>
              )}
            </div>
          </section>
          <div className="dashboard-side-widgets">
            <section className="pickup-widget">
              <span>SIAP DIAMBIL</span>
              <div className="pickup-book">
                <BookCover book={covers[0]} small />
                <div>
                  <h3>Perpustakaan Tengah Malam</h3>
                  <p>Matt Haig</p>
                </div>
              </div>
              <div className="pickup-place">
                <Icon name="book" size={17} />
                <div>
                  <b>UPT Perpustakaan UNS</b>
                  <p>Disimpan hingga 25 Okt</p>
                </div>
              </div>
              <button>Lihat detail pengambilan</button>
            </section>
            <section className="goal-widget">
              <div>
                <span>TARGET BACA 2025</span>
                <strong>
                  18 <i>/ 24</i>
                </strong>
              </div>
              <div className="goal-ring">
                <b>75%</b>
              </div>
              <p>6 buku lagi untuk mencapai targetmu.</p>
            </section>
          </div>
        </div>
      </section>
    </main>
  )
}

export default function App() {
  const [activeGenre, setActiveGenre] = useState("Semua")
  const [digital, setDigital] = useState(false)
  const [query, setQuery] = useState("")
  const [saved, setSaved] = useState<number[]>([])
  const [pendingSaveId, setPendingSaveId] = useState<number | null>(null)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [toast, setToast] = useState("")
  const [view, setView] = useState<View>("home")
  const [authToken, setAuthToken] = useState(
    () => sessionStorage.getItem("smartlib-token") || "",
  )
  const signedIn = Boolean(authToken)
  const [profileOpen, setProfileOpen] = useState(false)
  const [books, setBooks] = useState<CatalogBook[]>([])
  const [booksLoading, setBooksLoading] = useState(true)
  const [booksError, setBooksError] = useState("")
  const [selectedBook, setSelectedBook] = useState<CatalogBook | null>(null)
  const [pdfUrl, setPdfUrl] = useState("")
  const [pdfLoading, setPdfLoading] = useState(false)
  const [pdfError, setPdfError] = useState("")
  const pdfRequest = useRef<AbortController | null>(null)

  useEffect(() => {
    return () => {
      if (pdfUrl) URL.revokeObjectURL(pdfUrl)
    }
  }, [pdfUrl])

  useEffect(() => {
    if (!selectedBook) return

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        closeBookDetails()
      }
    }

    document.addEventListener("keydown", closeOnEscape)
    return () => document.removeEventListener("keydown", closeOnEscape)
  }, [selectedBook])

  useEffect(() => {
    let active = true

    async function loadBooks() {
      try {
        const response = await fetch("/api/books")
        const result = await response.json()

        if (!response.ok) {
          throw new Error(result.message || "Katalog tidak dapat dimuat.")
        }

        if (active) setBooks(result.books)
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

  const filtered = useMemo(
    () =>
      books.filter((book) => {
        const genreMatch = activeGenre === "Semua" || book.genre === activeGenre
        const formatMatch = digital ? book.type === "E-Book" : true
        const term = query.toLowerCase()
        const searchMatch =
          !term ||
          `${book.title} ${book.author} ${book.genre}`
            .toLowerCase()
            .includes(term)
        return genreMatch && formatMatch && searchMatch
      }),
    [activeGenre, books, digital, query],
  )
  const savedBooks = books.filter((book) => saved.includes(book.id))

  function toggleSavedBook(book: CatalogBook) {
    if (!signedIn) {
      setPendingSaveId(book.id)
      setView("login")
      return
    }

    setSaved((current) =>
      current.includes(book.id)
        ? current.filter((id) => id !== book.id)
        : [...current, book.id],
    )
  }

  function closeBookDetails() {
    pdfRequest.current?.abort()
    pdfRequest.current = null
    setSelectedBook(null)
    setPdfUrl("")
    setPdfLoading(false)
    setPdfError("")
  }

  function openBookDetails(book: CatalogBook) {
    pdfRequest.current?.abort()
    pdfRequest.current = null
    setSelectedBook(book)
    setPdfUrl("")
    setPdfLoading(false)
    setPdfError("")
  }

  async function readEbook(book: CatalogBook) {
    pdfRequest.current?.abort()
    const controller = new AbortController()
    pdfRequest.current = controller
    setPdfLoading(true)
    setPdfError("")
    setPdfUrl("")

    try {
      const response = await fetch(`/api/books/${book.id}/pdf`, {
        signal: controller.signal,
      })
      if (!response.ok) {
        const result = await response.json()
        throw new Error(result.message || "PDF tidak dapat dibuka.")
      }

      const pdf = await response.blob()
      setPdfUrl(URL.createObjectURL(pdf))
    } catch (requestError) {
      if (
        !(
          requestError instanceof DOMException &&
          requestError.name === "AbortError"
        )
      ) {
        setPdfError(
          requestError instanceof Error
            ? requestError.message
            : "Tidak dapat menghubungi server.",
        )
      }
    } finally {
      if (pdfRequest.current === controller) {
        pdfRequest.current = null
        setPdfLoading(false)
      }
    }
  }

  const genres = [
    "Semua",
    "Fiksi Ilmiah",
    "Biografi",
    "Novel Grafis",
    "Sejarah",
    "Pengembangan Diri",
  ]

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
              <BookCover book={selectedBook} small />
              <div>
                <p className="eyebrow">
                  <span /> {selectedBook.type}
                </p>
                <h2 id="book-dialog-title">
                  {selectedBook.title.replace(/\n/g, " ")}
                </h2>
                <p>{selectedBook.author}</p>
              </div>
            </div>
            <div className="book-dialog-content">
              <h3>Sinopsis</h3>
              <p>{selectedBook.synopsis || "Sinopsis buku belum tersedia."}</p>
              {selectedBook.type === "E-Book" ? (
                selectedBook.hasPdf ? (
                  <>
                    {!pdfUrl && (
                      <button
                        className="book-dialog-action"
                        onClick={() => void readEbook(selectedBook)}
                        disabled={pdfLoading}
                      >
                        {pdfLoading ? "Memuat PDF..." : "Baca E-Book"}
                        <Icon name="arrow" size={17} />
                      </button>
                    )}
                    {pdfError && (
                      <p className="book-dialog-error" role="alert">
                        {pdfError}
                      </p>
                    )}
                    {pdfUrl && (
                      <iframe
                        className="book-pdf-viewer"
                        src={pdfUrl}
                        title={`Baca ${selectedBook.title.replace(/\n/g, " ")}`}
                      />
                    )}
                  </>
                ) : (
                  <p className="book-dialog-note">
                    PDF E-Book ini belum tersedia di database.
                  </p>
                )
              ) : selectedBook.type === "Fisik" ? (
                <p className="book-dialog-note">
                  Buku fisik hanya dapat dipinjam langsung di UPT Perpustakaan
                  UNS, Surakarta.
                </p>
              ) : (
                <p className="book-dialog-note">
                  Informasi baca untuk format ini belum tersedia.
                </p>
              )}
            </div>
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
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari buku, penulis, genre..."
            aria-label="Cari buku"
          />
          <kbd>⌘ K</kbd>
        </label>
        <div className="header-actions">
          <button
            className="icon-button notification"
            aria-label="2 notifikasi jatuh tempo"
          >
            <Icon name="bell" size={19} />
            <span>2</span>
          </button>
          {!signedIn && (
            <button className="header-signin" onClick={() => setView("login")}>
              Masuk
            </button>
          )}
          <button
            className={signedIn ? "avatar signed-in" : "avatar"}
            aria-label="Buka profil"
            aria-expanded={signedIn ? profileOpen : undefined}
            onClick={() =>
              signedIn ? setProfileOpen(!profileOpen) : setView("dashboard")
            }
          >
            {signedIn ? "AM" : <Icon name="user" size={16} />}
          </button>
          {signedIn && profileOpen && (
            <div className="profile-menu">
              <div className="profile-menu-user">
                <span>AM</span>
                <div>
                  <strong>Alex Morgan</strong>
                  <small>alex@example.com</small>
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
                  sessionStorage.removeItem("smartlib-token")
                  setAuthToken("")
                  setSaved([])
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
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label="Buka atau tutup menu"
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
            sessionStorage.setItem("smartlib-token", auth.token)
            setAuthToken(auth.token)
            if (pendingSaveId !== null) {
              setSaved((current) =>
                current.includes(pendingSaveId)
                  ? current
                  : [...current, pendingSaveId],
              )
              setPendingSaveId(null)
            }
            setView("dashboard")
          }}
        />
      ) : view === "dashboard" ? (
        <Dashboard
          isSignedIn={signedIn}
          savedBooks={savedBooks}
          onNavigate={setView}
          onSignOut={() => {
            sessionStorage.removeItem("smartlib-token")
            setAuthToken("")
            setSaved([])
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
                <div className="welcome-card">
                  <div className="welcome-icon">
                    <Icon name="sparkle" size={18} />
                  </div>
                  <div>
                    <span>SELAMAT SIANG, ALEX</span>
                    <strong>Kami menemukan 12 buku baru untukmu</strong>
                  </div>
                  <button aria-label="Lihat rekomendasi">
                    <Icon name="arrow" size={18} />
                  </button>
                </div>
              </div>
              <div className="hero-showcase" aria-label="Buku populer">
                <span className="trend-label">
                  Populer minggu ini <b>06</b>
                </span>
                <div className="hero-covers">
                  <div className="hero-book hero-book-left">
                    <BookCover book={covers[1]} />
                  </div>
                  <div className="hero-book hero-book-center">
                    <BookCover book={covers[2]} />
                  </div>
                  <div className="hero-book hero-book-right">
                    <BookCover book={covers[4]} />
                  </div>
                </div>
                <div className="carousel-meta">
                  <span>03</span>
                  <div className="carousel-line">
                    <i />
                  </div>
                  <span>06</span>
                  <div className="carousel-buttons">
                    <button aria-label="Buku sebelumnya">←</button>
                    <button aria-label="Buku berikutnya">→</button>
                  </div>
                </div>
              </div>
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
                  Jelajahi lebih dari 2,4 juta judul dalam berbagai format,
                  suasana, dan bidang pengetahuan.
                </p>
              </div>
              <div className="search-matrix">
                <div className="matrix-search">
                  <Icon name="search" size={23} />
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Apa yang ingin kamu temukan?"
                    aria-label="Cari katalog"
                  />
                  <button
                    onClick={() =>
                      document
                        .querySelector("#book-grid")
                        ?.scrollIntoView({ behavior: "smooth" })
                    }
                  >
                    Cari <Icon name="arrow" size={17} />
                  </button>
                </div>
                <div className="filter-row">
                  <div className="genre-pills">
                    {genres.map((genre) => (
                      <button
                        key={genre}
                        className={activeGenre === genre ? "active" : ""}
                        onClick={() => setActiveGenre(genre)}
                      >
                        {genre}
                      </button>
                    ))}
                  </div>
                  <div className="format-switch">
                    <span className={!digital ? "active" : ""}>
                      <Icon name="book" size={16} /> Buku fisik terdekat
                    </span>
                    <button
                      className={digital ? "toggle on" : "toggle"}
                      onClick={() => setDigital(!digital)}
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
                <button className="text-button dark">
                  Lihat 48 pilihan <Icon name="arrow" size={18} />
                </button>
              </div>
              {booksLoading ? (
                <p className="empty-state">Memuat katalog buku...</p>
              ) : booksError ? (
                <div className="empty-state" role="alert">
                  <h3>Katalog tidak dapat dimuat</h3>
                  <p>{booksError}</p>
                </div>
              ) : filtered.length ? (
                <div className="book-grid">
                  {filtered.map((book, index) => (
                    <article
                      className={`book-card book-card-${index + 1}`}
                      key={book.id}
                    >
                      <div className="book-visual">
                        <div className={`book-glow ${book.className}`} />
                        <BookCover book={book} />
                        <button
                          className={`save-button ${
                            saved.includes(book.id) ? "saved" : ""
                          }`}
                          onClick={() => toggleSavedBook(book)}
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
                          <span>
                            <i />{" "}
                            {book.type === "Fisik"
                              ? "Tersedia di UPT Perpustakaan UNS"
                              : `${book.type} instan`}
                          </span>
                          <button
                            onClick={() => {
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
                    }}
                  >
                    Atur ulang filter
                  </button>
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
                <div className="shelf-strip">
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
                          <span>{book.type}</span>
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
                  <button>←</button>
                  <button>→</button>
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
                <div className="socials">
                  <a href="#" aria-label="Instagram">
                    <Icon name="instagram" />
                  </a>
                  <a href="#" aria-label="Facebook">
                    <Icon name="facebook" />
                  </a>
                </div>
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
                  <i /> Buka hari ini hingga 20.00
                </p>
              </div>
              <div className="footer-col">
                <h4>Jelajahi</h4>
                <a href="#discover">Telusuri katalog</a>
                <a href="#shelf">Perpustakaan digital</a>
                <a href="#">Riset & pembelajaran</a>
              </div>
              <div className="footer-col">
                <h4>Perpustakaanmu</h4>
                <button
                  onClick={() => setView("dashboard")}
                >
                  Akun saya
                </button>
                <button
                  onClick={() => setView("dashboard")}
                >
                  Pinjaman & pesanan
                </button>
                <button onClick={() => setView("register")}>
                  Dapatkan kartu anggota
                </button>
                <button className="chat-button">
                  <Icon name="chat" size={17} /> Hubungi pustakawan <i />
                </button>
              </div>
            </div>
            <div className="footer-bottom">
              <span>© 2025 SmartLib UNS</span>
              <div>
                <a href="#">Aksesibilitas</a>
                <a href="#">Privasi</a>
                <a href="#">Ketentuan</a>
              </div>
              <span>Dibuat untuk insan pembelajar</span>
            </div>
          </footer>
        </>
      )}
    </div>
  )
}
