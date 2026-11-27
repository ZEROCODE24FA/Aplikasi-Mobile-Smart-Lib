import { useEffect, useMemo, useState } from "react";
import { Loan, daysLate, daysUntil, formatDate, listLoans, loanStatus } from "../data";
import { Empty, Icon, PageHead } from "./ui";

type Filter = "all" | "late" | "soon";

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

  useEffect(() => {
    listLoans().then(setLoans);
  }, []);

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
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
