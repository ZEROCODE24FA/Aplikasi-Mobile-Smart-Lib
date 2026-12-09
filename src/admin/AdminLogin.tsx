import { FormEvent, useEffect, useState } from "react";
import { ADMIN_TOKEN_KEY } from "./auth";

// Endpoint backend admin (server/admin-routes.js).
const ADMIN_LOGIN_ENDPOINT = "/api/admin/login";
// Kembali ke situs perpustakaan untuk user.
const USER_SITE = "/";

const IconMail = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <path d="m3 7 9 6 9-6" />
  </svg>
);

const IconLock = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="4" y="11" width="16" height="10" rx="2" />
    <path d="M8 11V7a4 4 0 0 1 8 0v4" />
  </svg>
);

const IconEye = ({ off }: { off: boolean }) => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
    <circle cx="12" cy="12" r="3" />
    {off && <path d="M3 3l18 18" />}
  </svg>
);

const IconShield = () => (
  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 3 5 6v6c0 4.5 3 7.5 7 9 4-1.5 7-4.5 7-9V6l-7-3Z" />
    <path d="m9 12 2 2 4-4" />
  </svg>
);

const IconArrow = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);

export default function AdminLogin() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lockSecondsLeft, setLockSecondsLeft] = useState(0);

  useEffect(() => {
    if (lockSecondsLeft <= 0) return;
    const timer = window.setInterval(() => {
      setLockSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [lockSecondsLeft]);

  function formatCountdown(seconds: number) {
    const mins = String(Math.floor(seconds / 60)).padStart(2, "0");
    const secs = String(seconds % 60).padStart(2, "0");
    return `${mins}:${secs}`;
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (loading || lockSecondsLeft > 0) return;

    if (!email.trim() || !password) {
      setError("Email dan kata sandi wajib diisi.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await fetch(ADMIN_LOGIN_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password, remember }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => null);
        if (
          typeof data?.retryAfterSeconds === "number" &&
          data.retryAfterSeconds > 0
        ) {
          setLockSecondsLeft(Math.ceil(data.retryAfterSeconds));
        }
        throw new Error(data?.message ?? "Email atau kata sandi admin salah.");
      }

      setLockSecondsLeft(0);

      const data = await res.json();
      try {
        // "Tetap masuk" -> localStorage; kalau tidak, hilang saat tab ditutup.
        const keep = remember ? localStorage : sessionStorage;
        const other = remember ? sessionStorage : localStorage;
        other.removeItem(ADMIN_TOKEN_KEY);
        keep.setItem(ADMIN_TOKEN_KEY, data.token);
      } catch {
        throw new Error("Browser memblokir penyimpanan sesi. Aktifkan penyimpanan lalu coba lagi.");
      }

      // Muat ulang: App akan mendeteksi token dan menampilkan dashboard.
      window.location.reload();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Tidak dapat terhubung ke server. Coba lagi.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="adm-page">
      {/* Panel kiri: brand + visual */}
      <section className="adm-hero" aria-hidden="false">
        <a className="adm-brand" href={USER_SITE}>
          <span className="adm-brand__logo">S</span>
          <span className="adm-brand__name">SmartLib UNS</span>
        </a>

        <div className="adm-hero__copy">
          <p className="adm-eyebrow adm-eyebrow--light">Ruang kendali perpustakaan</p>
          <h1 className="adm-hero__title">
            Kelola koleksi,
            <br />
            <em>jaga setiap cerita.</em>
          </h1>
          <p className="adm-hero__lead">
            Masuk sebagai admin untuk mengelola katalog buku, peminjaman, dan
            anggota perpustakaan dalam satu tempat.
          </p>
        </div>

        <div className="adm-books" aria-hidden="true">
          <div className="adm-book adm-book--a">
            <span className="adm-book__tag">Katalog</span>
            <span className="adm-book__title">Koleksi Utama</span>
            <span className="adm-book__mark">SL</span>
          </div>
          <div className="adm-book adm-book--b">
            <span className="adm-book__tag">Arsip</span>
            <span className="adm-book__title">Data Anggota</span>
            <span className="adm-book__stripe" />
          </div>
        </div>

        <blockquote className="adm-quote">
          “Perpustakaan yang baik dirawat oleh tangan yang teliti.”
        </blockquote>
      </section>

      {/* Panel kanan: form */}
      <section className="adm-panel">
        <a className="adm-back" href={USER_SITE}>
          ← Kembali ke perpustakaan
        </a>

        <div className="adm-card">
          <p className="adm-eyebrow">Khusus admin</p>
          <span className="adm-badge">
            <IconShield /> Area terbatas
          </span>
          <h2 className="adm-title">
            Masuk ke <em>dashboard admin.</em>
          </h2>
          <p className="adm-subtitle">
            Gunakan akun admin yang diberikan oleh pengelola perpustakaan.
          </p>

          <form className="adm-form" onSubmit={handleSubmit} noValidate>
            {error && (
              <div className="adm-alert" role="alert">
                {error}
              </div>
            )}
            {lockSecondsLeft > 0 && (
              <div className="adm-alert" role="status">
                Akun terkunci sementara. Tunggu {formatCountdown(lockSecondsLeft)} untuk mencoba lagi.
              </div>
            )}

            <label className="adm-label" htmlFor="adm-email">
              Alamat email
            </label>
            <div className="adm-field">
              <span className="adm-field__icon"><IconMail /></span>
              <input
                id="adm-email"
                type="email"
                inputMode="email"
                autoComplete="username"
                placeholder="admin@uns.ac.id"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={loading}
                required
              />
            </div>

            <label className="adm-label" htmlFor="adm-password">
              Kata sandi
            </label>
            <div className="adm-field">
              <span className="adm-field__icon"><IconLock /></span>
              <input
                id="adm-password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                placeholder="Kata sandi admin"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={loading}
                required
              />
              <button
                type="button"
                className="adm-field__toggle"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
              >
                <IconEye off={showPassword} />
              </button>
            </div>

            <div className="adm-row">
              <label className="adm-check">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                  disabled={loading}
                />
                <span>Tetap masuk</span>
              </label>
              <span className="adm-hint">Lupa sandi? Hubungi super admin.</span>
            </div>

            <button
              className="adm-submit"
              type="submit"
              disabled={loading || lockSecondsLeft > 0}
            >
              <span>
                {loading
                  ? "Memeriksa..."
                  : lockSecondsLeft > 0
                    ? `Tunggu ${formatCountdown(lockSecondsLeft)}`
                    : "Masuk ke Dashboard Admin"}
              </span>
              {!loading && lockSecondsLeft === 0 && <IconArrow />}
            </button>
          </form>

          <p className="adm-foot">
            Bukan admin? <a href={USER_SITE}>Masuk sebagai anggota</a>
          </p>
        </div>
      </section>
    </main>
  );
}
