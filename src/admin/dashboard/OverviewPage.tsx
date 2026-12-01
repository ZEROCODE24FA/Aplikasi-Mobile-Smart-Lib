import { useEffect, useState } from "react";
import {
  AdminDashboardStats,
  Loan,
  daysLate,
  daysUntil,
  formatDate,
  getDashboardStats,
  listLoans,
} from "../data";
import { StatusBadge } from "./LoansPage";
import { Empty, Icon, IconName, PageHead } from "./ui";

export default function OverviewPage({ go }: { go: (page: string) => void }) {
  const [summary, setSummary] = useState<AdminDashboardStats | null>(null);
  const [loans, setLoans] = useState<Loan[] | null>(null);

  useEffect(() => {
    Promise.all([getDashboardStats(), listLoans()]).then(([s, l]) => {
      setSummary(s);
      setLoans(l);
    });
  }, []);

  const ready = summary && loans;
  const late = (loans ?? []).filter((l) => daysLate(l.dueAt) > 0);
  const soon = (loans ?? []).filter((l) => {
    const d = daysUntil(l.dueAt);
    return d >= 0 && d <= 3;
  });

  const stats: { label: string; value: number | string; icon: IconName; tone: string; to: string }[] = [
    { label: "Judul buku", value: ready ? summary.totalBooks : "–", icon: "book", tone: "blue", to: "buku" },
    { label: "Sedang dipinjam", value: ready ? summary.activeLoans : "–", icon: "loan", tone: "blue", to: "peminjaman" },
    { label: "Terlambat", value: ready ? summary.overdueLoans : "–", icon: "alert", tone: "red", to: "terlambat" },
    { label: "Jatuh tempo ≤ 3 hari", value: ready ? soon.length : "–", icon: "check", tone: "amber", to: "peminjaman-segera" },
  ];

  return (
    <>
      <PageHead eyebrow="Ringkasan" title="Selamat datang," accent="admin." />

      <div className="dash-stats">
        {stats.map((s) => (
          <button key={s.label} className={`dash-stat dash-stat--${s.tone}`} onClick={() => go(s.to)}>
            <span className="dash-stat__icon">
              <Icon name={s.icon} size={18} />
            </span>
            <span className="dash-stat__value">{s.value}</span>
            <span className="dash-stat__label">{s.label}</span>
          </button>
        ))}
      </div>

      <div className="dash-grid2">
        <section className="dash-card">
          <div className="dash-card__head">
            <h2>Perlu dihubungi</h2>
            <button className="dash-link" onClick={() => go("terlambat")}>
              Lihat semua →
            </button>
          </div>
          {!ready ? (
            <div className="dash-loading">Memuat…</div>
          ) : late.length === 0 ? (
            <Empty title="Tidak ada keterlambatan" hint="Semua peminjaman masih aman." />
          ) : (
            <ul className="dash-list">
              {[...late]
                .sort((a, b) => daysLate(b.dueAt) - daysLate(a.dueAt))
                .slice(0, 5)
                .map((l) => (
                  <li key={l.id}>
                    <div>
                      <strong>{l.borrower}</strong>
                      <small>{l.bookTitle}</small>
                    </div>
                    <StatusBadge loan={l} />
                  </li>
                ))}
            </ul>
          )}
        </section>

        <section className="dash-card">
          <div className="dash-card__head">
            <h2>Segera jatuh tempo</h2>
            <button className="dash-link" onClick={() => go("peminjaman-segera")}>
              Semua peminjaman →
            </button>
          </div>
          {!ready ? (
            <div className="dash-loading">Memuat…</div>
          ) : soon.length === 0 ? (
            <Empty title="Belum ada" hint="Tidak ada buku yang jatuh tempo dalam 3 hari ke depan." />
          ) : (
            <ul className="dash-list">
              {soon
                .sort((a, b) => a.dueAt.localeCompare(b.dueAt))
                .map((l) => (
                  <li key={l.id}>
                    <div>
                      <strong>{l.borrower}</strong>
                      <small>
                        {l.bookTitle} · {formatDate(l.dueAt)}
                      </small>
                    </div>
                    <StatusBadge loan={l} />
                  </li>
                ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
