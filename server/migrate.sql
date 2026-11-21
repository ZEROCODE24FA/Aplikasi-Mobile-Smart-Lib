-- =====================================================
-- SmartLib UNS — Migrasi Database (Tahap 1)
-- 
-- Jalankan SETELAH smartlib.sql dan admin.sql:
--   mysql -u root -p < server/migrate.sql
--
-- File ini menambahkan:
--   - Kolom 'stock' di tabel books
--   - Kolom 'phone' di tabel users
--   - Tabel 'loans' (peminjaman)
--   - Tabel 'fines' (denda)
--
-- Total tabel setelah migrasi: 5
--   users, books, admins, loans, fines
-- =====================================================

USE smartlib_uns;

-- -------------------------------------------------
-- 1. Tambah kolom 'stock' ke tabel books
--    Menyimpan jumlah eksemplar buku yang tersedia.
--    Default 1 supaya buku lama tetap valid.
-- -------------------------------------------------
ALTER TABLE books ADD COLUMN stock INT UNSIGNED NOT NULL DEFAULT 1;

-- -------------------------------------------------
-- 2. Tambah kolom 'phone' ke tabel users
--    Opsional, dipakai admin untuk menghubungi peminjam.
-- -------------------------------------------------
ALTER TABLE users ADD COLUMN phone VARCHAR(20) NULL;

-- -------------------------------------------------
-- 3. Tabel peminjaman (loans)
--
--    RELASI (Foreign Key):
--      loans.user_id  → users.id   (siapa yang pinjam)
--      loans.book_id  → books.id   (buku apa)
--      loans.admin_id → admins.id  (admin yang memproses)
--
--    STATUS:
--      'dipinjam'      → buku masih di tangan peminjam
--      'dikembalikan'  → buku sudah dikembalikan
-- -------------------------------------------------
CREATE TABLE IF NOT EXISTS loans (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id     BIGINT UNSIGNED NOT NULL,
  book_id     BIGINT UNSIGNED NOT NULL,
  admin_id    BIGINT UNSIGNED NOT NULL,
  status      ENUM('dipinjam', 'dikembalikan') NOT NULL DEFAULT 'dipinjam',
  borrowed_at DATE        NOT NULL,
  due_at      DATE        NOT NULL,
  returned_at DATE        NULL DEFAULT NULL,
  created_at  TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP,

  PRIMARY KEY (id),

  -- Foreign keys: relasi antar tabel
  CONSTRAINT fk_loans_user
    FOREIGN KEY (user_id)  REFERENCES users(id)  ON DELETE RESTRICT,
  CONSTRAINT fk_loans_book
    FOREIGN KEY (book_id)  REFERENCES books(id)  ON DELETE RESTRICT,
  CONSTRAINT fk_loans_admin
    FOREIGN KEY (admin_id) REFERENCES admins(id) ON DELETE RESTRICT,

  -- Index: mempercepat query filter & pencarian
  INDEX idx_loans_status   (status),
  INDEX idx_loans_due_at   (due_at),
  INDEX idx_loans_user_id  (user_id),
  INDEX idx_loans_book_id  (book_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -------------------------------------------------
-- 4. Tabel denda (fines)
--
--    RELASI:
--      fines.loan_id → loans.id  (denda dari peminjaman mana)
--
--    UNIQUE KEY pada loan_id: satu peminjaman hanya bisa
--    punya satu catatan denda.
--
--    STATUS:
--      'belum_bayar' → denda belum dilunasi
--      'lunas'       → sudah dibayar
-- -------------------------------------------------
CREATE TABLE IF NOT EXISTS fines (
  id         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  loan_id    BIGINT UNSIGNED NOT NULL,
  amount     INT UNSIGNED    NOT NULL COMMENT 'Jumlah denda dalam rupiah',
  status     ENUM('belum_bayar', 'lunas') NOT NULL DEFAULT 'belum_bayar',
  paid_at    DATE      NULL DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

  PRIMARY KEY (id),

  CONSTRAINT fk_fines_loan
    FOREIGN KEY (loan_id) REFERENCES loans(id) ON DELETE CASCADE,

  UNIQUE KEY fines_loan_unique (loan_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
