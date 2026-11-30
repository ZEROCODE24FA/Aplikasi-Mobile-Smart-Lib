import { useState } from "react";
import {
  Loan,
  ReturnResult,
  daysLate,
  estimateFine,
  formatDate,
  formatRupiah,
  returnLoan,
} from "../data";
import Modal from "./Modal";

// Dialog konfirmasi pengembalian buku. Dipakai di halaman Peminjaman dan Terlambat.
// Denda yang tampil hanya perkiraan; angka final dihitung server saat disimpan.
export default function ReturnModal({
  loan,
  onClose,
  onDone,
}: {
  loan: Loan;
  onClose: () => void;
  onDone: (result: ReturnResult) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const late = daysLate(loan.dueAt);
  const fine = estimateFine(loan.dueAt);

  async function submit() {
    setBusy(true);
    setError("");
    try {
      onDone(await returnLoan(loan.id));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memproses pengembalian.");
      setBusy(false);
    }
  }

  return (
    <Modal
      title="Kembalikan buku"
      onClose={onClose}
      footer={
        <>
          <button className="dash-btn" onClick={onClose} disabled={busy}>
            Batal
          </button>
          <button className="dash-btn dash-btn--primary" onClick={submit} disabled={busy}>
            {busy ? "Memproses…" : "Ya, kembalikan"}
          </button>
        </>
      }
    >
      <div className="dash-return-facts">
        <span>
          <strong>{loan.borrower}</strong> · {loan.libraryCard}
        </span>
        <span>{loan.bookTitle}</span>
        <span>Jatuh tempo: {formatDate(loan.dueAt)}</span>
      </div>
      {late > 0 ? (
        <div className="dash-notice dash-notice--warn" role="status">
          Terlambat {late} hari. Denda sekitar {formatRupiah(fine)} akan dibuat
          otomatis dan tampil di Manajemen Denda serta akun anggota.
        </div>
      ) : (
        <div className="dash-notice dash-notice--ok" role="status">
          Dikembalikan tepat waktu, tidak ada denda.
        </div>
      )}
      {error && (
        <div className="dash-notice dash-notice--err" role="alert">
          {error}
        </div>
      )}
    </Modal>
  );
}
