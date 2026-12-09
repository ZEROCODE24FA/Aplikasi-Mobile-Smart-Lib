
import { ReactNode, useEffect, useState } from "react";
import { AdminProfile } from "../auth";
import { daysLate, listLoans } from "../data";
import { Icon, IconName } from "./ui";

export const PAGES: { id: string; label: string; icon: IconName }[] = [
  { id: "ringkasan", label: "Ringkasan", icon: "dashboard" },
  { id: "buku", label: "Kelola Buku", icon: "book" },
  { id: "peminjaman", label: "Peminjaman", icon: "loan" },
  { id: "terlambat", label: "Terlambat", icon: "alert" },
  { id: "denda", label: "Manajemen Denda", icon: "alert" },
  { id: "pengguna", label: "Manajemen Pengguna", icon: "users" },
  { id: "log", label: "Log Aktivitas", icon: "alert" },
];

export default function Layout({
  admin,
  page,
  go,
  onLogout,
  children,
}: {
  admin: AdminProfile;
  page: string;
  go: (page: string) => void;
  onLogout: () => void;
  children: ReactNode;
}) {
  const [lateCount, setLateCount] = useState<number | null>(null);

  useEffect(() => {
    const refresh = () =>
      listLoans()
        .then((l) =>
          setLateCount(l.filter((x) => daysLate(x.dueAt) > 0).length),
        )
        .catch(() => {});
    refresh();
    window.addEventListener("smartlib:loans-changed", refresh);
    return () => window.removeEventListener("smartlib:loans-changed", refresh);
  }, [page]);

  const initials = admin.name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <div className="dash-shell">
      <aside className="dash-side">
        <a className="adm-brand" href="/">
          <span className="adm-brand__logo">S</span>
          <span className="adm-brand__name">SmartLib UNS</span>
        </a>

        <span className="dash-side__tag">Panel admin</span>

        <nav className="dash-nav" aria-label="Menu admin">
          {PAGES.map((p) => (
            <button
              key={p.id}
              className={page === p.id ? "is-on" : ""}
              aria-current={page === p.id ? "page" : undefined}
              onClick={() => go(p.id)}
            >
              <Icon name={p.icon} size={17} />
              <span>{p.label}</span>
              {p.id === "terlambat" && lateCount ? (
                <b>{lateCount}</b>
              ) : null}
            </button>
          ))}
        </nav>

        <div className="dash-side__foot">
          <div className="dash-me">
            <span className="dash-me__avatar">{initials || "A"}</span>
            <div>
              <strong>{admin.name}</strong>
              <small>{admin.email}</small>
            </div>
          </div>

          <button className="dash-logout" onClick={onLogout}>
            <Icon name="logout" /> Keluar
          </button>
        </div>
      </aside>

      <main className="dash-main" id="konten">
        {children}
      </main>
    </div>
  );
}
