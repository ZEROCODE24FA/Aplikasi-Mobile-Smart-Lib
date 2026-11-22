-- =====================================================
-- SmartLib UNS — Migrasi 002: Loans (Peminjaman) & Fines (Denda)
-- 
-- Jalankan setelah admin.sql. Untuk database lama, jalankan juga
-- 001_phone_and_ebook_details.sql lebih dahulu bila kolom telepon/E-Book belum ada.
--   mysql -u root -p < server/migrations/002_loans_and_fines.sql
-- =====================================================

USE smartlib_uns;

-- 1. Tambah kolom 'stock' ke tabel books jika belum ada
SET @dbname = DATABASE();
SET @tablename = "books";
SET @columnname = "stock";
SET @preparedStatement = (SELECT IF(
  (
    SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
    WHERE
      TABLE_SCHEMA = @dbname
      AND TABLE_NAME = @tablename
      AND COLUMN_NAME = @columnname
  ) > 0,
  "SELECT 1",
  "ALTER TABLE books ADD COLUMN stock INT UNSIGNED NOT NULL DEFAULT 1;"
));
PREPARE alterIfNotExists FROM @preparedStatement;
EXECUTE alterIfNotExists;
DEALLOCATE PREPARE alterIfNotExists;

-- 2. Pastikan kolom library_card ada di tabel users (opsional/nullable)
SET @columnname = "library_card";
SET @tablename = "users";
SET @preparedStatement = (SELECT IF(
  (
    SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
    WHERE
      TABLE_SCHEMA = @dbname
      AND TABLE_NAME = @tablename
      AND COLUMN_NAME = @columnname
  ) > 0,
  "SELECT 1",
  "ALTER TABLE users ADD COLUMN library_card VARCHAR(40) NULL AFTER phone;"
));
PREPARE alterIfNotExists FROM @preparedStatement;
EXECUTE alterIfNotExists;
DEALLOCATE PREPARE alterIfNotExists;

-- 3. Tabel peminjaman (loans)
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

  CONSTRAINT fk_loans_user
    FOREIGN KEY (user_id)  REFERENCES users(id)  ON DELETE RESTRICT,
  CONSTRAINT fk_loans_book
    FOREIGN KEY (book_id)  REFERENCES books(id)  ON DELETE RESTRICT,
  CONSTRAINT fk_loans_admin
    FOREIGN KEY (admin_id) REFERENCES admins(id) ON DELETE RESTRICT,

  INDEX idx_loans_status   (status),
  INDEX idx_loans_due_at   (due_at),
  INDEX idx_loans_user_id  (user_id),
  INDEX idx_loans_book_id  (book_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Tabel denda (fines)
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
