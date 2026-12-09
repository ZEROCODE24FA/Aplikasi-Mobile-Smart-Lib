import { FormEvent, Fragment, useEffect, useState } from "react";
import { getToken } from "../auth";
import "./logs-page.css";

type Level = "info" | "warn" | "error";

type LogEntry = {
  id: number;
  createdAt: string;
  level: Level;
  type: string;
  message: string;
  actorType: "admin" | "user" | "guest";
  actorId: number | null;
  actorEmail: string | null;
  ip: string | null;
  method: string | null;
  path: string | null;
  status: number | null;
  userAgent: string | null;
  details: unknown;
};

type Stats = {
  last24h: number;
  byType: Record<string, number>;
  byLevel: Record<string, number>;
  topFailedIps: { ip: string; total: number }[];
};

const PAGE_SIZE = 25;

const TYPE_LABELS: Record<string, string> = {
  AUTH_SUCCESS: "Login/registrasi berhasil",
  AUTH_FAILURE: "Gagal autentikasi",
  ACCESS_DENIED: "Akses ditolak",
  RATE_LIMITED: "Rate limit",
  SUSPICIOUS_REQUEST: "Request mencurigakan",
  ADMIN_ACTION: "Aksi admin",
  SERVER_ERROR: "Error sistem",
};

async function apiGet<T>(url: string): Promise<T> {
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${getToken() ?? ""}` },
  });
  if (!res.ok) {
    throw new Error(
      res.status === 401 || res.status === 403
        ? "Sesi admin berakhir. Silakan login ulang."
        : `Gagal memuat data (${res.status}).`,
    );
  }
  return res.json() as Promise<T>;
}

function formatTime(iso: string) {
  return new Date(iso).toLocaleString("id-ID", {
    dateStyle: "medium",
    timeStyle: "medium",
  });
}

export default function LogsPage() {
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [level, setLevel] = useState("");
  const [type, setType] = useState("");
  const [q, setQ] = useState("");
  const [draftQ, setDraftQ] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [openId, setOpenId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");

    const params = new URLSearchParams({
      page: String(page),
      pageSize: String(PAGE_SIZE),
    });
    if (level) params.set("level", level);
    if (type) params.set("type", type);
    if (q) params.set("q", q);

    Promise.all([
      apiGet<{ logs: LogEntry[]; total: number }>(
        `/api/admin/logs?${params.toString()}`,
      ),
      apiGet<{ stats: Stats }>("/api/admin/logs/stats"),
    ])
      .then(([list, summary]) => {
        if (cancelled) return;
        setLogs(list.logs);
        setTotal(list.total);
        setStats(summary.stats);
      })
      .catch((e: unknown) => {
        if (!cancelled)
          setError(e instanceof Error ? e.message : "Gagal memuat log.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [level, type, q, page, reloadKey]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  function submitSearch(e: FormEvent) {
    e.preventDefault();
    setPage(1);
    setQ(draftQ.trim());
  }

  return (
    <div className="logs-page">
      <div className="logs-head">
        <div>
          <h1>Log Aktivitas</h1>
          <p>Pencatatan login, kegagalan autentikasi, request mencurigakan, dan error sistem.</p>
        </div>
        <button
          className="logs-refresh"
          onClick={() => setReloadKey((k) => k + 1)}
          disabled={loading}
        >
          {loading ? "Memuat…" : "Segarkan"}
        </button>
      </div>

      {stats && (
        <>
          <div className="logs-stats">
            <div className="logs-stat">
              <span>Total 24 jam</span>
              <strong>{stats.last24h}</strong>
            </div>
            <div className="logs-stat">
              <span>Gagal autentikasi</span>
              <strong>{stats.byType.AUTH_FAILURE ?? 0}</strong>
            </div>
            <div className="logs-stat">
              <span>Request mencurigakan</span>
              <strong>{stats.byType.SUSPICIOUS_REQUEST ?? 0}</strong>
            </div>
            <div className="logs-stat">
              <span>Error sistem</span>
              <strong>{stats.byLevel.error ?? 0}</strong>
            </div>
          </div>

          {stats.topFailedIps.length > 0 && (
            <div className="logs-ips">
              <h2>IP dengan gagal login terbanyak (24 jam)</h2>
              <ul>
                {stats.topFailedIps.map((row) => (
                  <li key={row.ip}>
                    {row.ip} · {row.total}x
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}

      <form className="logs-filters" onSubmit={submitSearch}>
        <select
          value={level}
          onChange={(e) => {
            setPage(1);
            setLevel(e.target.value);
          }}
          aria-label="Filter level"
        >
          <option value="">Semua level</option>
          <option value="info">Info</option>
          <option value="warn">Warn</option>
          <option value="error">Error</option>
        </select>
        <select
          value={type}
          onChange={(e) => {
            setPage(1);
            setType(e.target.value);
          }}
          aria-label="Filter jenis"
        >
          <option value="">Semua jenis</option>
          {Object.entries(TYPE_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <input
          value={draftQ}
          onChange={(e) => setDraftQ(e.target.value)}
          placeholder="Cari pesan, email, IP, atau path"
          aria-label="Cari log"
        />
        <button type="submit">Cari</button>
      </form>

      <div className="logs-tablewrap">
        {error ? (
          <div className="logs-error">{error}</div>
        ) : !loading && logs.length === 0 ? (
          <div className="logs-empty">Belum ada log yang cocok.</div>
        ) : (
          <table className="logs-table">
            <thead>
              <tr>
                <th>Waktu</th>
                <th>Level</th>
                <th>Jenis</th>
                <th>Pesan</th>
                <th>Pelaku</th>
                <th>IP</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((log) => (
                <Fragment key={log.id}>
                  <tr
                    className="logs-row"
                    onClick={() => setOpenId(openId === log.id ? null : log.id)}
                  >
                    <td>{formatTime(log.createdAt)}</td>
                    <td>
                      <span className={`logs-badge logs-badge--${log.level}`}>
                        {log.level}
                      </span>
                    </td>
                    <td>{TYPE_LABELS[log.type] ?? log.type}</td>
                    <td>{log.message}</td>
                    <td>
                      {log.actorEmail ??
                        (log.actorId ? `${log.actorType} #${log.actorId}` : log.actorType)}
                    </td>
                    <td>{log.ip ?? "-"}</td>
                  </tr>
                  {openId === log.id && (
                    <tr className="logs-detail">
                      <td colSpan={6}>
                        <dl>
                          <dt>Request</dt>
                          <dd>
                            {log.method ?? "-"} {log.path ?? ""}
                            {log.status ? ` → ${log.status}` : ""}
                          </dd>
                          <dt>User agent</dt>
                          <dd>{log.userAgent ?? "-"}</dd>
                        </dl>
                        {log.details != null && (
                          <pre>{JSON.stringify(log.details, null, 2)}</pre>
                        )}
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="logs-pager">
        <button onClick={() => setPage((p) => p - 1)} disabled={page <= 1 || loading}>
          ← Sebelumnya
        </button>
        <span>
          Halaman {page} dari {totalPages} · {total} log
        </span>
        <button
          onClick={() => setPage((p) => p + 1)}
          disabled={page >= totalPages || loading}
        >
          Berikutnya →
        </button>
      </div>
    </div>
  );
}