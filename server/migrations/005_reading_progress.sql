-- =====================================================
-- SmartLib UNS — Migrasi 005: Progres membaca E-Book
--
-- Jalankan setelah 004_pickup_requests.sql:
--   mysql -u root -p < server/migrations/005_reading_progress.sql
--
-- Menyediakan tabel `reading_progress` untuk menyimpan halaman terakhir
-- dan status "Sudah dibaca" (is_completed) E-Book anggota di database.
-- =====================================================

USE smartlib_uns;

CREATE TABLE IF NOT EXISTS reading_progress (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL,
  book_id BIGINT UNSIGNED NOT NULL,
  current_page INT UNSIGNED NOT NULL DEFAULT 1,
  total_pages INT UNSIGNED NULL,
  is_completed TINYINT(1) NOT NULL DEFAULT 0,
  last_read_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    ON UPDATE CURRENT_TIMESTAMP,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

  PRIMARY KEY (id),

  UNIQUE KEY uq_reading_progress_user_book (user_id, book_id),

  CONSTRAINT fk_reading_progress_user
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,

  CONSTRAINT fk_reading_progress_book
    FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Jika tabel reading_progress sudah ada dari versi migrate.sql sebelumnya,
-- pastikan kolom is_completed tersedia.
SET @dbname = DATABASE();
SET @preparedStatement = (SELECT IF(
  (
    SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = @dbname
      AND TABLE_NAME = 'reading_progress'
      AND COLUMN_NAME = 'is_completed'
  ) > 0,
  "SELECT 1",
  "ALTER TABLE reading_progress ADD COLUMN is_completed TINYINT(1) NOT NULL DEFAULT 0 AFTER total_pages;"
));
PREPARE alterIfNotExists FROM @preparedStatement;
EXECUTE alterIfNotExists;
DEALLOCATE PREPARE alterIfNotExists;
