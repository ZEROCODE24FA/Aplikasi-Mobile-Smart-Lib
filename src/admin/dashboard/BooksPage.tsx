import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import {
  Book,
  COVERS,
  FORMATS,
  GENRES,
  Loan,
  NewBook,
  adjustBookStock,
  cleanTitle,
  coverCss,
  createBook,
  listBooks,
  listLoans,
  removeBook,
  uploadBookPdf,
} from "../data";
import Modal from "./Modal";
import { Empty, Icon, PageHead } from "./ui";

type Notice = { kind: "ok" | "err"; text: string } | null;

const EMPTY_FORM = {
  title: "",
  author: "",
  genre: GENRES[0],
  rating: "4.5",
  stock: "1",
  format: FORMATS[0] as string,
  coverClass: COVERS[0].value,
  synopsis: "",
};

const INTELLIGENCE_BOOK_FORM = {
  title: "Filsafat Intelijen Negara Republik Indonesia",
  author: "A.M. Hendropriyono",
  genre: "Non-Fiksi",
  rating: "0",
  stock: "0",
  format: "Buku Elektronik",
  coverClass: COVERS[0].value,
  synopsis:
    "Buku ini mengulas dasar pemikiran intelijen negara Indonesia dan perannya menghadapi ancaman yang terus berubah, baik fisik maupun nonfisik. Melalui pembahasan hakikat intelijen, kerja intelijen dalam dan luar negeri, ekosistem, serta pilar-pilar filsafatnya, penulis menekankan pentingnya kecepatan dan ketepatan dalam mendeteksi ancaman dengan Pancasila sebagai landasan nilai.",
};

export default function BooksPage() {
  const [books, setBooks] = useState<Book[] | null>(null);
  const [loans, setLoans] = useState<Loan[]>([]);
  const [query, setQuery] = useState("");
  const [genre, setGenre] = useState("");
  const [adding, setAdding] = useState(false);
  const [prefillIntelligenceBook, setPrefillIntelligenceBook] = useState(false);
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

  const hasIntelligenceBook = (books ?? []).some(
    (book) =>
      cleanTitle(book.title).toLocaleLowerCase("id") ===
      INTELLIGENCE_BOOK_FORM.title.toLocaleLowerCase("id"),
  );

  const [stockBusyId, setStockBusyId] = useState<number | null>(null);

  async function handleStock(book: Book, delta: number) {
    if (stockBusyId !== null) return;
    setStockBusyId(book.id);
    try {
      const next = await adjustBookStock(book.id, delta);
      setBooks((prev) =>
        (prev ?? []).map((b) => (b.id === book.id ? { ...b, ...next } : b)),
      );
    } catch (error) {
      setNotice({
        kind: "err",
        text: error instanceof Error ? error.message : "Stok gagal diperbarui.",
      });
    } finally {
      setStockBusyId(null);
    }
  }

  async function handleCreate(input: NewBook, pdfFile: File | null) {
    const created = await createBook(input);
    let savedBook = created;
    let pdfUploadError = "";

    if (pdfFile && created.format === "Buku Elektronik") {
      try {
        await uploadBookPdf(created.id, pdfFile);
        savedBook = { ...created, hasPdf: true };
      } catch (error) {
        pdfUploadError =
          error instanceof Error
            ? error.message
            : "PDF gagal diunggah. Coba unggah ulang dari tabel buku.";
      }
    }

    setBooks((prev) => [...(prev ?? []), savedBook]);
    setAdding(false);
    if (pdfUploadError) {
      setNotice({
        kind: "err",
        text: `“${cleanTitle(savedBook.title)}” ditambahkan, tetapi upload PDF gagal: ${pdfUploadError}`,
      });
    } else {
      setNotice({
        kind: "ok",
        text: `“${cleanTitle(savedBook.title)}” berhasil ditambahkan${savedBook.hasPdf ? " beserta PDF-nya" : ""}.`,
      });
    }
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
        {books && !hasIntelligenceBook && (
          <button
            className="dash-btn"
            onClick={() => {
              setPrefillIntelligenceBook(true);
              setAdding(true);
            }}
            data-prefill-intelligence-book
          >
            Tambah Filsafat Intelijen
          </button>
        )}
        <button
          className="dash-btn dash-btn--primary"
          onClick={() => {
            setPrefillIntelligenceBook(false);
            setAdding(true);
          }}
        >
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
                  <th className="num">Stok</th>
                  <th className="num">Dipinjam/dipesan</th>
                  <th className="num">Tersedia</th>
                  <th className="act">
                    <span className="sr-only">Aksi</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {shown.map((b) => {
                  const n = borrowedCount(b);
                  const activeLoans = b.activeLoans ?? n;
                  const available =
                    b.available ??
                    (b.stock === undefined
                      ? undefined
                      : Math.max(b.stock - activeLoans, 0));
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
                      <td className="num">
                        {b.format === "Fisik" ? (
                          <div className="dash-stepper">
                            <button
                              className="dash-iconbtn"
                              onClick={() => handleStock(b, -1)}
                              disabled={
                                stockBusyId !== null ||
                                (b.stock ?? 0) <= activeLoans
                              }
                              aria-label={`Kurangi stok ${cleanTitle(b.title)}`}
                              title="Kurangi stok"
                            >
                              −
                            </button>
                            <span>{b.stock ?? "—"}</span>
                            <button
                              className="dash-iconbtn"
                              onClick={() => handleStock(b, 1)}
                              disabled={stockBusyId !== null}
                              aria-label={`Tambah stok ${cleanTitle(b.title)}`}
                              title="Tambah stok"
                            >
                              +
                            </button>
                          </div>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="num">
                        {b.format === "Fisik" ? activeLoans : "—"}
                      </td>
                      <td className="num">
                        {b.format === "Fisik" ? available ?? "—" : "—"}
                      </td>
                      <td className="act">
                        <div className="dash-book-actions">
                          {b.format === "Buku Elektronik" && (
                            <LocalPdfPicker
                              bookId={b.id}
                              hasPdf={b.hasPdf}
                              bookTitle={cleanTitle(b.title)}
                              onUploaded={() => {
                                setBooks((prev) =>
                                  (prev ?? []).map((item) =>
                                    item.id === b.id ? { ...item, hasPdf: true } : item,
                                  ),
                                );
                                setNotice({
                                  kind: "ok",
                                  text: `PDF untuk “${cleanTitle(b.title)}” berhasil disimpan ke database.`,
                                });
                              }}
                              onError={(msg) => setNotice({ kind: "err", text: msg })}
                            />
                          )}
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
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {adding && (
        <AddBookModal
          onClose={() => setAdding(false)}
          onSave={handleCreate}
          initialForm={
            prefillIntelligenceBook ? INTELLIGENCE_BOOK_FORM : EMPTY_FORM
          }
        />
      )}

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
  initialForm,
}: {
  onClose: () => void;
  onSave: (input: NewBook, pdfFile: File | null) => Promise<void>;
  initialForm: typeof EMPTY_FORM;
}) {
  const [form, setForm] = useState(initialForm);
  const [pdfFile, setPdfFile] = useState<File | null>(null);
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
    const stock = Number(form.stock);
    if (
      form.format === "Fisik" &&
      (form.stock === "" || !Number.isInteger(stock) || stock < 0)
    ) {
      e.stock = "Stok harus berupa bilangan bulat minimal 0.";
    }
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
      await onSave(
        {
          title: form.title.trim(),
          author: form.author.trim(),
          genre: form.genre.trim(),
          rating: Math.round(Number(form.rating) * 10) / 10,
          format: form.format as NewBook["format"],
          stock: form.format === "Fisik" ? Number(form.stock) : 0,
          coverClass: form.coverClass,
          synopsis: form.synopsis.trim(),
        },
        form.format === "Buku Elektronik" ? pdfFile : null,
      );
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

        {form.format === "Fisik" && (
          <Field label="Stok buku fisik" error={errors.stock}>
            <input
              type="number"
              min="0"
              step="1"
              value={form.stock}
              onChange={(e) => set("stock")(e.target.value)}
              aria-describedby="physical-stock-hint"
            />
            <p id="physical-stock-hint" className="dash-field__hint">
              Masukkan jumlah eksemplar yang dimiliki. Buku yang sedang
              dipinjam akan mengurangi jumlah yang tersedia.
            </p>
          </Field>
        )}

        {form.format === "Buku Elektronik" && (
          <div className="dash-field">
            <span className="adm-label">PDF E-Book</span>
            <LocalPdfPicker
              bookTitle={form.title.trim() || "E-Book"}
              onFileSelect={setPdfFile}
            />
            <p className="dash-field__hint">
              File PDF (maks. 15 MB) akan langsung diunggah dan disimpan ke
              database saat buku disimpan.
            </p>
          </div>
        )}

        <Field label="Sinopsis">
          <textarea
            value={form.synopsis}
            onChange={(event) => set("synopsis")(event.target.value)}
            maxLength={3000}
            rows={5}
            placeholder="Tulis ringkasan singkat isi buku."
          />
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

function LocalPdfPicker({
  bookId,
  hasPdf,
  bookTitle,
  onFileSelect,
  onUploaded,
  onError,
}: {
  bookId?: number;
  hasPdf?: boolean;
  bookTitle: string;
  onFileSelect?: (file: File | null) => void;
  onUploaded?: () => void;
  onError?: (message: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!file) {
      setPreviewUrl("");
      return;
    }

    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0] ?? null;
    event.target.value = "";
    setError("");

    if (!selected) return;
    if (
      selected.type !== "application/pdf" &&
      !selected.name.toLowerCase().endsWith(".pdf")
    ) {
      setFile(null);
      onFileSelect?.(null);
      setError("Pilih berkas dengan format PDF.");
      return;
    }
    if (selected.size > 15 * 1024 * 1024) {
      setFile(null);
      onFileSelect?.(null);
      setError("Ukuran file PDF maksimal 15 MB.");
      return;
    }

    setFile(selected);
    onFileSelect?.(selected);

    if (bookId !== undefined) {
      setUploading(true);
      try {
        await uploadBookPdf(bookId, selected);
        onUploaded?.();
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Gagal mengunggah PDF ke server.";
        setError(message);
        onError?.(message);
      } finally {
        setUploading(false);
      }
    }
  }

  return (
    <div className="dash-pdf-picker">
      <input
        ref={inputRef}
        className="sr-only"
        type="file"
        accept="application/pdf,.pdf"
        onChange={handleFileChange}
        aria-label={`Pilih PDF untuk ${bookTitle}`}
      />
      <button
        type="button"
        className="dash-btn dash-btn--upload"
        disabled={uploading}
        onClick={() => inputRef.current?.click()}
      >
        {uploading
          ? "Mengunggah…"
          : file || hasPdf
            ? "Ganti PDF"
            : "Tambah PDF"}
      </button>
      {file && (
        <div className="dash-pdf-picker__file" role="status">
          <span title={file.name}>{file.name}</span>
          {previewUrl && (
            <a href={previewUrl} target="_blank" rel="noreferrer">
              Pratinjau PDF
            </a>
          )}
          <small>
            {bookId !== undefined
              ? uploading
                ? "Sedang menyimpan PDF ke database..."
                : error
                  ? "Upload gagal, coba pilih ulang."
                  : "PDF tersimpan di database untuk dibaca anggota."
              : "Siap diunggah saat buku disimpan."}
          </small>
        </div>
      )}
      {!file && hasPdf && (
        <div className="dash-pdf-picker__file" role="status">
          <small>PDF tersedia di database.</small>
        </div>
      )}
      {error && <span className="dash-field__err">{error}</span>}
    </div>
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
