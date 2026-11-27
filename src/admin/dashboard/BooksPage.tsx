import { FormEvent, useEffect, useMemo, useState } from "react";
import {
  Book,
  COVERS,
  FORMATS,
  GENRES,
  Loan,
  NewBook,
  cleanTitle,
  coverCss,
  createBook,
  listBooks,
  listLoans,
  removeBook,
} from "../data";
import Modal from "./Modal";
import { Empty, Icon, PageHead } from "./ui";

type Notice = { kind: "ok" | "err"; text: string } | null;

const EMPTY_FORM = {
  title: "",
  author: "",
  genre: GENRES[0],
  rating: "4.5",
  format: FORMATS[0] as string,
  coverClass: COVERS[0].value,
};

export default function BooksPage() {
  const [books, setBooks] = useState<Book[] | null>(null);
  const [loans, setLoans] = useState<Loan[]>([]);
  const [query, setQuery] = useState("");
  const [genre, setGenre] = useState("");
  const [adding, setAdding] = useState(false);
  const [toDelete, setToDelete] = useState<Book | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [notice, setNotice] = useState<Notice>(null);

  useEffect(() => {
    Promise.all([listBooks(), listLoans()]).then(([b, l]) => {
      setBooks(b);
      setLoans(l);
    });
  }, []);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(t);
  }, [notice]);

  const genres = useMemo(
    () => Array.from(new Set((books ?? []).map((b) => b.genre))).sort(),
    [books],
  );

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (books ?? []).filter(
      (b) =>
        (!genre || b.genre === genre) &&
        (!q ||
          cleanTitle(b.title).toLowerCase().includes(q) ||
          b.author.toLowerCase().includes(q)),
    );
  }, [books, query, genre]);

  function borrowedCount(book: Book) {
    const t = cleanTitle(book.title);
    return loans.filter((l) => l.bookTitle === t).length;
  }

  async function handleCreate(input: NewBook) {
    const created = await createBook(input);
    setBooks((prev) => [...(prev ?? []), created]);
    setAdding(false);
    setNotice({ kind: "ok", text: `“${cleanTitle(created.title)}” berhasil ditambahkan.` });
  }

  async function handleDelete() {
    if (!toDelete || deleting) return;
    const target = toDelete;
    setDeleting(true);
    setDeleteError("");
    try {
      await removeBook(target.id);
      setBooks((prev) => (prev ?? []).filter((b) => b.id !== target.id));
      setNotice({ kind: "ok", text: `“${cleanTitle(target.title)}” dihapus dari katalog.` });
      setToDelete(null);
    } catch (error) {
      setNotice({
        kind: "err",
        text:
          error instanceof Error
            ? error.message
            : "Buku gagal dihapus. Periksa koneksi lalu coba lagi.",
      });
      setDeleteError(
        error instanceof Error
          ? error.message
          : "Buku gagal dihapus. Periksa koneksi lalu coba lagi.",
      );
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <PageHead eyebrow="Katalog" title="Kelola" accent="buku.">
        <button className="dash-btn dash-btn--primary" onClick={() => setAdding(true)}>
          <Icon name="plus" /> Tambah buku
        </button>
      </PageHead>

      <div className="dash-live" role="status" aria-live="polite">
        {notice && (
          <div className={`dash-notice dash-notice--${notice.kind}`}>
            <Icon name={notice.kind === "ok" ? "check" : "alert"} /> {notice.text}
          </div>
        )}
      </div>

      <div className="dash-toolbar">
        <label className="dash-search">
          <Icon name="search" />
          <input
            type="search"
            placeholder="Cari judul atau penulis…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Cari buku"
          />
        </label>
        <select
          className="dash-select"
          value={genre}
          onChange={(e) => setGenre(e.target.value)}
          aria-label="Filter genre"
        >
          <option value="">Semua genre</option>
          {genres.map((g) => (
            <option key={g}>{g}</option>
          ))}
        </select>
        <span className="dash-count">
          {books ? `${shown.length} dari ${books.length} buku` : "Memuat…"}
        </span>
      </div>

      <section className="dash-card dash-card--flush">
        {!books ? (
          <div className="dash-loading">Memuat katalog…</div>
        ) : shown.length === 0 ? (
          <Empty
            title="Tidak ada buku yang cocok"
            hint="Ubah kata kunci atau filter genre, atau tambahkan buku baru."
          />
        ) : (
          <div className="dash-tablewrap">
            <table className="dash-table">
              <thead>
                <tr>
                  <th>Buku</th>
                  <th>Genre</th>
                  <th>Format</th>
                  <th className="num">Rating</th>
                  <th>Dipinjam</th>
                  <th className="act">
                    <span className="sr-only">Aksi</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {shown.map((b) => {
                  const n = borrowedCount(b);
                  return (
                    <tr key={b.id}>
                      <td>
                        <div className="dash-bookcell">
                          <span
                            className="dash-thumb"
                            style={{ background: coverCss(b.coverClass) }}
                            role="img"
                            aria-label={`Sampul ${cleanTitle(b.title)}`}
                          >
                            <span>{cleanTitle(b.title)}</span>
                          </span>
                          <div>
                            <strong>{cleanTitle(b.title)}</strong>
                            <small>{b.author}</small>
                          </div>
                        </div>
                      </td>
                      <td>{b.genre}</td>
                      <td>
                        <span className="dash-chip">{b.format}</span>
                      </td>
                      <td className="num">{b.rating.toFixed(1)}</td>
                      <td>
                        {n > 0 ? (
                          <span className="dash-badge dash-badge--info">{n} peminjam</span>
                        ) : (
                          <span className="dash-muted">Tersedia</span>
                        )}
                      </td>
                      <td className="act">
                        <button
                          className="dash-iconbtn dash-iconbtn--danger"
                          onClick={() => {
                            setDeleteError("");
                            setToDelete(b);
                          }}
                          aria-label={`Hapus ${cleanTitle(b.title)}`}
                          title="Hapus buku"
                        >
                          <Icon name="trash" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {adding && <AddBookModal onClose={() => setAdding(false)} onSave={handleCreate} />}

      {toDelete && (
        <Modal
          title="Hapus buku?"
          onClose={() => {
            setDeleteError("");
            setToDelete(null);
          }}
          footer={
            <>
              <button
                className="dash-btn"
                onClick={() => {
                  setDeleteError("");
                  setToDelete(null);
                }}
                disabled={deleting}
              >
                Batal
              </button>
              <button
                className="dash-btn dash-btn--danger"
                onClick={handleDelete}
                disabled={deleting || borrowedCount(toDelete) > 0}
              >
                <Icon name="trash" /> {deleting ? "Menghapus…" : "Ya, hapus"}
              </button>
            </>
          }
        >
          <p className="dash-confirm">
            “<strong>{cleanTitle(toDelete.title)}</strong>” karya {toDelete.author} akan dihapus dari katalog.
            Tindakan ini tidak bisa dibatalkan.
          </p>
          {deleteError && (
            <div className="dash-notice dash-notice--err" role="alert">
              <Icon name="alert" /> {deleteError}
            </div>
          )}
          {borrowedCount(toDelete) > 0 && (
            <div className="dash-notice dash-notice--warn" role="status">
              <Icon name="alert" /> Buku ini masih dipinjam {borrowedCount(toDelete)} orang. Kembalikan dahulu sebelum menghapusnya.
            </div>
          )}
        </Modal>
      )}
    </>
  );
}

function AddBookModal({
  onClose,
  onSave,
}: {
  onClose: () => void;
  onSave: (input: NewBook) => Promise<void>;
}) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const set = (key: keyof typeof EMPTY_FORM) => (value: string) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => (e[key] ? { ...e, [key]: "" } : e));
  };

  function validate() {
    const e: Record<string, string> = {};
    if (!form.title.trim()) e.title = "Judul wajib diisi.";
    else if (form.title.trim().length > 255) e.title = "Judul maksimal 255 karakter.";
    if (!form.author.trim()) e.author = "Penulis wajib diisi.";
    else if (form.author.trim().length > 160) e.author = "Nama penulis maksimal 160 karakter.";
    if (!form.genre.trim()) e.genre = "Genre wajib diisi.";
    const r = Number(form.rating);
    if (form.rating === "" || Number.isNaN(r) || r < 0 || r > 5) e.rating = "Rating antara 0 dan 5.";
    return e;
  }

  async function submit(ev: FormEvent) {
    ev.preventDefault();
    if (saving) return;
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length) return;

    setSaving(true);
    try {
      await onSave({
        title: form.title.trim(),
        author: form.author.trim(),
        genre: form.genre.trim(),
        rating: Math.round(Number(form.rating) * 10) / 10,
        format: form.format as NewBook["format"],
        coverClass: form.coverClass,
      });
    } catch {
      setErrors({ form: "Gagal menyimpan buku. Coba lagi." });
      setSaving(false);
    }
  }

  return (
    <Modal
      title="Tambah buku baru"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="dash-btn" onClick={onClose}>
            Batal
          </button>
          <button type="submit" form="add-book-form" className="dash-btn dash-btn--primary" disabled={saving}>
            {saving ? "Menyimpan…" : "Simpan buku"}
          </button>
        </>
      }
    >
      <form id="add-book-form" className="dash-form" onSubmit={submit} noValidate>
        {errors.form && <div className="adm-alert" role="alert">{errors.form}</div>}

        <Field label="Judul" error={errors.title}>
          <input value={form.title} onChange={(e) => set("title")(e.target.value)} maxLength={255} placeholder="Contoh: Laut Ketenangan" />
        </Field>
        <Field label="Penulis" error={errors.author}>
          <input value={form.author} onChange={(e) => set("author")(e.target.value)} maxLength={160} placeholder="Nama penulis" />
        </Field>

        <div className="dash-form__row">
          <Field label="Genre" error={errors.genre}>
            <input
              list="genre-options"
              value={form.genre}
              onChange={(e) => set("genre")(e.target.value)}
              maxLength={80}
            />
            <datalist id="genre-options">
              {GENRES.map((g) => (
                <option key={g} value={g} />
              ))}
            </datalist>
          </Field>
          <Field label="Rating (0–5)" error={errors.rating}>
            <input
              type="number"
              step="0.1"
              min="0"
              max="5"
              value={form.rating}
              onChange={(e) => set("rating")(e.target.value)}
            />
          </Field>
        </div>

        <Field label="Format">
          <div className="dash-seg" role="radiogroup" aria-label="Format buku">
            {FORMATS.map((f) => (
              <button
                type="button"
                key={f}
                role="radio"
                aria-checked={form.format === f}
                className={form.format === f ? "is-on" : ""}
                onClick={() => set("format")(f)}
              >
                {f}
              </button>
            ))}
          </div>
        </Field>

        <Field label="Warna sampul">
          <div className="dash-covers" role="radiogroup" aria-label="Warna sampul">
            {COVERS.map((c) => (
              <button
                type="button"
                key={c.value}
                role="radio"
                aria-checked={form.coverClass === c.value}
                aria-label={c.label}
                title={c.label}
                className={form.coverClass === c.value ? "is-on" : ""}
                style={{ background: c.css }}
                onClick={() => set("coverClass")(c.value)}
              />
            ))}
          </div>
        </Field>
      </form>
    </Modal>
  );
}

function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <label className={`dash-field${error ? " has-error" : ""}`}>
      <span className="adm-label">{label}</span>
      {children}
      {error && <span className="dash-field__err">{error}</span>}
    </label>
  );
}
