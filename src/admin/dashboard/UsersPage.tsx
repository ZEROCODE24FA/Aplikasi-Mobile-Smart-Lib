
import { useEffect, useState } from "react";
import { AdminUser, listUsers } from "../data";

export default function UsersPage() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadUsers() {
      setLoading(true);
      setError("");

      try {
        const result = await listUsers(search, page, 10);

        if (!active) return;

        setUsers(result.users);
        setTotal(result.pagination.total);
        setTotalPages(Math.max(1, result.pagination.totalPages));
      } catch (err) {
        if (!active) return;

        setError(
          err instanceof Error
            ? err.message
            : "Gagal mengambil data pengguna."
        );
      } finally {
        if (active) setLoading(false);
      }
    }

    loadUsers();

    return () => {
      active = false;
    };
  }, [search, page]);

  function handleSearch(value: string) {
    setSearch(value);
    setPage(1);
  }

  return (
    <section className="dash-page">
      <div className="dash-page-header">
        <div>
          <h1>Manajemen Pengguna</h1>
          <p>Kelola dan pantau data anggota perpustakaan.</p>
        </div>
      </div>

      <div className="dash-stats">
        <div className="dash-stat">
          <span>Total Anggota</span>
          <strong>{total}</strong>
        </div>
      </div>

      <div className="dash-toolbar">
        <label className="dash-search">
          <span className="sr-only">Cari pengguna</span>
          <input
            type="search"
            value={search}
            onChange={(event) => handleSearch(event.target.value)}
            placeholder="Cari nama, email, atau nomor kartu..."
          />
        </label>
      </div>

      {error && (
        <div className="dash-error">
          {error}
        </div>
      )}

      <div className="dash-tablewrap">
        <table className="dash-table">
          <thead>
            <tr>
              <th>No.</th>
              <th>Nama Anggota</th>
              <th>Email</th>
              <th>Nomor Kartu</th>
              <th>Nomor Telepon</th>
              <th>Peminjaman Aktif</th>
              <th>Tanggal Daftar</th>
            </tr>
          </thead>

          <tbody>
            {loading ? (
              <tr>
                <td colSpan={7}>Memuat data pengguna...</td>
              </tr>
            ) : users.length === 0 ? (
              <tr>
                <td colSpan={7}>
                  {search
                    ? "Pengguna tidak ditemukan."
                    : "Belum ada pengguna terdaftar."}
                </td>
              </tr>
            ) : (
              users.map((user, index) => (
                <tr key={user.id}>
                  <td>{(page - 1) * 10 + index + 1}</td>
                  <td>{user.fullName}</td>
                  <td>{user.email}</td>
                  <td>{user.libraryCard || "-"}</td>
                  <td>{user.phone || "-"}</td>
                  <td>{user.activeLoans}</td>
                  <td>{user.createdAt || "-"}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="dash-pagination">
        <span>
          Halaman {page} dari {totalPages}
        </span>

        <div>
          <button
            type="button"
            className="dash-btn"
            disabled={page <= 1 || loading}
            onClick={() => setPage((current) => current - 1)}
          >
            Sebelumnya
          </button>

          <button
            type="button"
            className="dash-btn"
            disabled={page >= totalPages || loading}
            onClick={() => setPage((current) => current + 1)}
          >
            Berikutnya
          </button>
        </div>
      </div>
    </section>
  );
}
