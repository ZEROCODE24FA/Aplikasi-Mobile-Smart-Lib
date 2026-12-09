
import { useCallback, useEffect, useState } from "react";
import AdminLogin from "./AdminLogin";
import { AdminProfile, clearToken, fetchMe } from "./auth";
import BooksPage from "./dashboard/BooksPage";
import FinesPage from "./dashboard/FinesPage";
import Layout, { PAGES } from "./dashboard/Layout";
import LoansPage from "./dashboard/LoansPage";
import OverduePage from "./dashboard/OverduePage";
import OverviewPage from "./dashboard/OverviewPage";
import UsersPage from "./dashboard/UsersPage";
import LogsPage from "./dashboard/LogsPage";

type Session =
  | { status: "loading" }
  | { status: "guest" }
  | { status: "admin"; admin: AdminProfile };

// Hanya saat npm run dev: buka /admin.html?preview=1
// untuk melihat dashboard tanpa login.
// Otomatis hilang di build produksi.
const PREVIEW =
  import.meta.env.DEV &&
  new URLSearchParams(window.location.search).get("preview") === "1";

function readPage(): string {
  const id = window.location.hash.replace(/^#*\/?/, "");
  return id === "peminjaman-segera" ||
    PAGES.some((p) => p.id === id)
    ? id
    : "ringkasan";
}

export default function App() {
  const [session, setSession] = useState<Session>({ status: "loading" });
  const [page, setPage] = useState(readPage);

  useEffect(() => {
    if (PREVIEW) {
      setSession({
        status: "admin",
        admin: {
          id: 0,
          name: "Admin Contoh",
          email: "admin@uns.ac.id",
        },
      });
      return;
    }

    fetchMe().then((admin) =>
      setSession(admin ? { status: "admin", admin } : { status: "guest" }),
    );
  }, []);

  useEffect(() => {
    const onHash = () => setPage(readPage());

    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const go = useCallback((id: string) => {
    window.location.hash = `/${id}`;
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const logout = useCallback(() => {
    clearToken();
    window.location.hash = "";
    window.location.reload();
  }, []);

  if (session.status === "loading") {
    return <div className="dash-boot">Memeriksa sesi admin…</div>;
  }

  if (session.status === "guest") {
    return <AdminLogin />;
  }

  return (
    <Layout
      admin={session.admin}
      page={page === "peminjaman-segera" ? "peminjaman" : page}
      go={go}
      onLogout={logout}
    >
      {page === "ringkasan" && <OverviewPage go={go} />}
      {page === "buku" && <BooksPage />}
      {(page === "peminjaman" || page === "peminjaman-segera") && (
        <LoansPage
          key={page}
          initialFilter={page === "peminjaman-segera" ? "soon" : "all"}
        />
      )}
      {page === "terlambat" && <OverduePage />}
      {page === "denda" && <FinesPage />}
      {page === "pengguna" && <UsersPage />}
      {page === "log" && <LogsPage />}
    </Layout>
  );
}
