import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Loan,
  PickupRequest,
  ReturnResult,
  confirmPickup,
  daysLate,
  daysUntil,
  estimateFine,
  formatDate,
  formatRupiah,
  listLoans,
  listPickupRequests,
  loanStatus,
} from "../data";
import { Empty, Icon, PageHead } from "./ui";
import ReturnModal from "./ReturnModal";

type Filter = "all" | "late" | "soon" | "pickup";

export function StatusBadge({ loan }: { loan: Loan }) {
  const status = loanStatus(loan.dueAt);
  const config: Record<ReturnType<typeof loanStatus>, { cls: string; label: string }> = {
    terlambat: { cls: "danger", label: "Terlambat" },
    segera: { cls: "warn", label: "Segera jatuh tempo" },
    aman: { cls: "ok", label: "Aman" },
  };
  const { cls, label } = config[status];
  return <span className={`dash-badge dash-badge--${cls}`}>{label}</span>;
}

export default function LoansPage({
  initialFilter = "all",
}: {
  initialFilter?: Filter;
}) {
  const [loans, setLoans] = useState<Loan[] | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>(initialFilter);
  const [pickups, setPickups] = useState<PickupRequest[] | null>(null);
  const [pickupError, setPickupError] = useState("");
  const [confirmingId, setConfirmingId] = useState<number | null>(null);
  const [returning, setReturning] = useState<Loan | null>(null);
  const [notice, setNotice] = useState<{ kind: "ok" | "warn"; text: string; fine: boolean } | null>(null);
  const closeReturn = useCallback(() => setReturning(null), []);

  function handleReturned(result: ReturnResult) {
    setReturning(null);
    setNotice({ kind: result.fine ? "warn" : "ok", text: result.message, fine: Boolean(result.fine) });
    listLoans().then(setLoans);
  }

  function reloadPickups() {
    listPickupRequests()
      .then((rows) => {
        setPickups(rows);
        setPickupError("");
      })
      .catch((e) => {
        setPickups([]);
        setPickupError(e instanceof Error ? e.message : "Gagal memuat permintaan.");
      });
  }

  useEffect(() => {
    listLoans().then(setLoans);
    reloadPickups();
  }, []);

  async function handleConfirm(id: number) {
    setConfirmingId(id);
    try {
      await confirmPickup(id);
      reloadPickups();
      listLoans().then(setLoans);
    } catch (e) {
      setPickupError(e instanceof Error ? e.message : "Gagal mengonfirmasi pengambilan.");
    } finally {
      setConfirmingId(null);
    }
  }

  const counts = useMemo(() => {
    const all = loans ?? [];
    return {
      all: all.length,
      late: all.filter((l) => daysLate(l.dueAt) > 0).length,
      soon: all.filter((l) => {
        const d = daysLate(l.dueAt);
        return d <= 0 && d >= -3;
      }).length,
    };
  }, [loans]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (loans ?? [])
      .filter((l) => {
        const lateDays = daysLate(l.dueAt);
        const daysRemaining = daysUntil(l.dueAt);
        if (filter === "late" && lateDays <= 0) return false;
        if (filter === "soon" && !(daysRemaining >= 0 && daysRemaining <= 3)) return false;
        return (
          !q ||
          l.borrower.toLowerCase().includes(q) ||
          l.bookTitle.toLowerCase().includes(q) ||
          l.libraryCard.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.dueAt.localeCompare(b.dueAt));
  }, [loans, query, filter]);

  const tabs: { id: Filter; label: string; n: number }[] = [
    { id: "all", label: "Semua", n: counts.all },
    { id: "late", label: "Terlambat", n: counts.late },
    { id: "soon", label: "Segera jatuh tempo", n: counts.soon },
    { id: "pickup", label: "Menunggu diambil", n: pickups?.length ?? 0 },
  ];

  return (
    <>
      <PageHead eyebrow="Sirkulasi" title="Buku yang" accent="sedang dipinjam." />

      <div className="dash-toolbar">
        <div className="dash-tabs" role="tablist" aria-label="Filter peminjaman">
          {tabs.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={filter === t.id}
              className={filter === t.id ? "is-on" : ""}
              onClick={() => setFilter(t.id)}
            >
              {t.label} <span>{t.n}</span>
            </button>
          ))}
        </div>
        <label className="dash-search">
          <Icon name="search" />
          <input
            type="search"
            placeholder="Cari peminjam, buku, atau no. kartu…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Cari peminjaman"
          />
        </label>
      </div>

      {notice && (
        <div className={`dash-notice dash-notice--${notice.kind}`} role="status">
          {notice.text}
          {notice.fine && <a href="#/denda">Lihat di Manajemen Denda</a>}
        </div>
      )}

      {filter === "pickup" ? (
        <section className="dash-card dash-card--flush">
          {pickupError && <div className="dash-loading">{pickupError}</div>}
          {!pickups ? (
            <div className="dash-loading">Memuat permintaan pengambilan…</div>
          ) : pickups.length === 0 ? (
            <Empty
              title="Tidak ada permintaan"
              hint="Belum ada anggota yang menunggu pengambilan buku."
            />
          ) : (
            <div className="dash-tablewrap">
              <table className="dash-table">
                <thead>
                  <tr>
                    <th>Peminjam</th>
                    <th>Buku</th>
                    <th>Kode</th>
                    <th>Batas ambil</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {pickups
                    .filter((p) => {
                      const q = query.trim().toLowerCase();
                      return (
                        !q ||
                        p.borrower.toLowerCase().includes(q) ||
                        p.bookTitle.toLowerCase().includes(q) ||
                        p.libraryCard.toLowerCase().includes(q) ||
                        p.pickupCode.toLowerCase().includes(q)
                      );
                    })
                    .map((p) => (
                      <tr key={p.id}>
                        <td>
                          <strong>{p.borrower}</strong>
                          <small>{p.libraryCard}</small>
                        </td>
                        <td>{p.bookTitle}</td>
                        <td>
                          <strong>{p.pickupCode}</strong>
                        </td>
                        <td>
                          {p.pickupExpiresAt
                            ? formatDate(p.pickupExpiresAt.slice(0, 10))
                            : "-"}
                        </td>
                        <td>
                          <button
                            disabled={confirmingId === p.id}
                            onClick={() => handleConfirm(p.id)}
                          >
                            {confirmingId === p.id ? "Memproses…" : "Konfirmasi diambil"}
                          </button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : (
      <section className="dash-card dash-card--flush">
        {!loans ? (
          <div className="dash-loading">Memuat data peminjaman…</div>
        ) : shown.length === 0 ? (
          <Empty title="Tidak ada peminjaman" hint="Tidak ada data yang cocok dengan filter ini." />
        ) : (
          <div className="dash-tablewrap">
            <table className="dash-table">
              <thead>
                <tr>
                  <th>Peminjam</th>
                  <th>Buku</th>
                  <th>Dipinjam</th>
                  <th>Jatuh tempo</th>
                  <th>Status</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((l) => (
                  <tr key={l.id}>
                    <td>
                      <strong>{l.borrower}</strong>
                      <small>{l.libraryCard}</small>
                    </td>
                    <td>{l.bookTitle}</td>
                    <td>{formatDate(l.borrowedAt)}</td>
                    <td>{formatDate(l.dueAt)}</td>
                    <td>
                      <StatusBadge loan={l} />
                      {daysLate(l.dueAt) > 0 && (
                        <small className="dash-finehint">
                          Denda sementara {formatRupiah(estimateFine(l.dueAt))}
                        </small>
                      )}
                    </td>
                    <td>
                      <button className="dash-btn dash-btn--primary" onClick={() => setReturning(l)}>
                        Kembalikan
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      )}

      {returning && (
        <ReturnModal loan={returning} onClose={closeReturn} onDone={handleReturned} />
      )}
    </>
  );
}
