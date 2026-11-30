import { useCallback, useEffect, useState } from "react";
import {
  Loan,
  ReturnResult,
  daysLate,
  estimateFine,
  formatDate,
  formatRupiah,
  listLoans,
  mailLink,
  reminderMessage,
  whatsappLink,
} from "../data";
import { Empty, Icon, PageHead } from "./ui";
import ReturnModal from "./ReturnModal";

export default function OverduePage() {
  const [loans, setLoans] = useState<Loan[] | null>(null);
  const [copiedId, setCopiedId] = useState<number | null>(null);

  const [returning, setReturning] = useState<Loan | null>(null);
  const [notice, setNotice] = useState<{ kind: "ok" | "warn"; text: string; fine: boolean } | null>(null);
  const closeReturn = useCallback(() => setReturning(null), []);

  const reload = useCallback(() => {
    listLoans().then((all) =>
      setLoans(
        all
          .filter((l) => daysLate(l.dueAt) > 0)
          .sort((a, b) => daysLate(b.dueAt) - daysLate(a.dueAt)),
      ),
    );
  }, []);

  useEffect(reload, [reload]);

  function handleReturned(result: ReturnResult) {
    setReturning(null);
    setNotice({ kind: result.fine ? "warn" : "ok", text: result.message, fine: Boolean(result.fine) });
    reload();
  }

  async function copy(loan: Loan) {
    try {
      await navigator.clipboard.writeText(reminderMessage(loan));
      setCopiedId(loan.id);
      setTimeout(() => setCopiedId((id) => (id === loan.id ? null : id)), 2000);
    } catch {
      window.prompt("Salin pesan berikut:", reminderMessage(loan));
    }
  }

  return (
    <>
      <PageHead eyebrow="Tindak lanjut" title="Peminjam yang" accent="terlambat." />

      <p className="dash-lead">
        Urut dari yang paling lama terlambat. Tombol WhatsApp dan Email membuka aplikasinya dengan
        pesan pengingat yang sudah terisi, tinggal dikirim.
      </p>

      {notice && (
        <div className={`dash-notice dash-notice--${notice.kind}`} role="status">
          {notice.text}
          {notice.fine && <a href="#/denda">Lihat di Manajemen Denda</a>}
        </div>
      )}

      {!loans ? (
        <div className="dash-card dash-loading">Memuat data keterlambatan…</div>
      ) : loans.length === 0 ? (
        <section className="dash-card">
          <Empty title="Tidak ada keterlambatan" hint="Semua buku yang dipinjam masih dalam batas waktu." />
        </section>
      ) : (
        <div className="dash-late">
          {loans.map((l) => {
            const d = daysLate(l.dueAt);
            return (
              <article className="dash-card dash-latecard" key={l.id}>
                <div className="dash-latecard__days" aria-label={`Terlambat ${d} hari`}>
                  <b>{d}</b>
                  <span>hari</span>
                </div>
                <div className="dash-latecard__main">
                  <h3>{l.borrower}</h3>
                  <p>
                    <strong>{l.bookTitle}</strong>
                  </p>
                  <small>
                    {l.libraryCard} · Jatuh tempo {formatDate(l.dueAt)}
                  </small>
                  <small>
                    {l.phone} · {l.email}
                  </small>
                  <small className="dash-finehint">
                    Denda sementara {formatRupiah(estimateFine(l.dueAt))}
                  </small>
                </div>
                <div className="dash-latecard__act">
                  <a className="dash-btn dash-btn--wa" href={whatsappLink(l)} target="_blank" rel="noreferrer">
                    <Icon name="chat" /> WhatsApp
                  </a>
                  <a
                    className={`dash-btn dash-btn--mail${l.email ? "" : " is-disabled"}`}
                    href={l.email ? mailLink(l) : undefined}
                    target="_blank"
                    rel="noreferrer"
                    aria-disabled={!l.email}
                    aria-label={`Kirim pengingat email ke ${l.borrower}`}
                    title={l.email ? "Buka aplikasi email" : "Alamat email belum tersedia"}
                  >
                    <Icon name="mail" /> Email
                  </a>
                  <button className="dash-btn dash-btn--primary" onClick={() => setReturning(l)}>
                    <Icon name="check" /> Kembalikan
                  </button>
                  <button className="dash-btn" onClick={() => copy(l)}>
                    <Icon name={copiedId === l.id ? "check" : "copy"} />
                    {copiedId === l.id ? "Tersalin" : "Salin pesan"}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {returning && (
        <ReturnModal loan={returning} onClose={closeReturn} onDone={handleReturned} />
      )}
    </>
  );
}
