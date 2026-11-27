
import { useCallback, useEffect, useState } from "react";
import { adminFetch } from "../data";

type Fine = {
  id: number;
  loanId: number;
  amount: number;
  status: "belum_bayar" | "lunas";
  paidAt: string | null;
  createdAt: string;
  borrower: string;
  libraryCard: string;
  email: string;
  bookTitle: string;
  dueAt: string;
  returnedAt: string | null;
  daysLate: number;
};

type Pagination = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

const formatRupiah = (amount: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);

const formatDate = (value: string | null) => {
  if (!value) return "-";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
};

export default function FinesPage() {
  const [fines, setFines] = useState<Fine[]>([]);
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 50,
    total: 0,
    totalPages: 1,
  });
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("semua");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [processingId, setProcessingId] = useState<number | null>(null);

  const loadFines = useCallback(async (page = 1) => {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: "50",
      });

      if (search.trim()) {
        params.set("search", search.trim());
      }

      if (status !== "semua") {
        params.set("status", status);
      }

      const result = await adminFetch<{
        fines?: Fine[];
        pagination?: Pagination;
      }>(
        `/api/admin/fines?${params.toString()}`,
      );

      setFines(result.fines ?? []);
      setPagination(
        result.pagination ?? {
          page: 1,
          limit: 50,
          total: 0,
          totalPages: 1,
        },
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal memuat data denda.",
      );
    } finally {
      setLoading(false);
    }
  }, [search, status]);

  useEffect(() => {
    loadFines(1);
  }, [loadFines]);

  const markAsPaid = async (fine: Fine) => {
    const confirmed = window.confirm(
      `Tandai denda ${fine.borrower} sebesar ${formatRupiah(fine.amount)} sebagai lunas?`,
    );

    if (!confirmed) return;

    setProcessingId(fine.id);
    setError("");

    try {
      await adminFetch(`/api/admin/fines/${fine.id}/pay`, {
        method: "PUT",
      });

      await loadFines(pagination.page);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal memperbarui status denda.",
      );
    } finally {
      setProcessingId(null);
    }
  };

  const unpaidTotal = fines
    .filter((fine) => fine.status === "belum_bayar")
    .reduce((total, fine) => total + Number(fine.amount), 0);

  const paidCount = fines.filter(
    (fine) => fine.status === "lunas",
  ).length;

  return (
    <div className="dash-page">
      <div className="dash-page-header">
        <div>
          <h1>Manajemen Denda</h1>
          <p>Kelola pembayaran denda keterlambatan peminjaman buku.</p>
        </div>
      </div>

      <div className="dash-stats">
        <div className="dash-stat">
          <span>Total Denda</span>
          <strong>{pagination.total}</strong>
        </div>

        <div className="dash-stat">
          <span>Denda Belum Dibayar</span>
          <strong>{formatRupiah(unpaidTotal)}</strong>
        </div>

        <div className="dash-stat">
          <span>Denda Lunas</span>
          <strong>{paidCount}</strong>
        </div>
      </div>

      <div className="dash-toolbar">
        <input
          type="search"
          placeholder="Cari nama peminjam atau judul buku..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />

        <select
          className="dash-select"
          value={status}
          onChange={(event) => setStatus(event.target.value)}
        >
          <option value="semua">Semua Status</option>
          <option value="belum_bayar">Belum Dibayar</option>
          <option value="lunas">Lunas</option>
        </select>
      </div>

      {error && <p className="dash-error" role="alert">{error}</p>}

      {loading ? (
        <p>Memuat data denda...</p>
      ) : fines.length === 0 ? (
        <p>Belum ada data denda.</p>
      ) : (
        <div className="dash-table-wrap">
          <table className="dash-table">
            <thead>
              <tr>
                <th>Peminjam</th>
                <th>Buku</th>
                <th>Terlambat</th>
                <th>Jumlah Denda</th>
                <th>Status</th>
                <th>Tanggal Dibayar</th>
                <th>Aksi</th>
              </tr>
            </thead>

            <tbody>
              {fines.map((fine) => (
                <tr key={fine.id}>
                  <td>
                    <strong>{fine.borrower}</strong>
                    <br />
                    <small>{fine.libraryCard}</small>
                  </td>

                  <td>{fine.bookTitle}</td>

                  <td>{fine.daysLate} hari</td>

                  <td>{formatRupiah(Number(fine.amount))}</td>

                  <td>
                    <span
                      className={
                        fine.status === "lunas"
                          ? "dash-badge dash-badge-success"
                          : "dash-badge dash-badge-warning"
                      }
                    >
                      {fine.status === "lunas" ? "Lunas" : "Belum Dibayar"}
                    </span>
                  </td>

                  <td>{formatDate(fine.paidAt)}</td>

                  <td>
                    {fine.status === "belum_bayar" ? (
                      <button
                        type="button"
                        className="dash-btn dash-btn--primary"
                        disabled={processingId === fine.id}
                        onClick={() => markAsPaid(fine)}
                      >
                        {processingId === fine.id
                          ? "Memproses..."
                          : "Tandai Lunas"}
                      </button>
                    ) : (
                      <span>-</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!loading && pagination.totalPages > 1 && (
        <div className="dash-pagination">
          <button
            type="button"
            className="dash-btn"
            disabled={pagination.page <= 1}
            onClick={() => loadFines(pagination.page - 1)}
          >
            Sebelumnya
          </button>

          <span>
            Halaman {pagination.page} dari {pagination.totalPages}
          </span>

          <button
            type="button"
            className="dash-btn"
            disabled={pagination.page >= pagination.totalPages}
            onClick={() => loadFines(pagination.page + 1)}
          >
            Berikutnya
          </button>
        </div>
      )}
    </div>
  );
}
