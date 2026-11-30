-- =====================================================
-- SmartLib UNS — Migrasi 004: Permintaan pengambilan buku fisik
--
-- Jalankan setelah 002 dan 003:
--   mysql -u root -p < server/migrations/004_pickup_requests.sql
--
-- Isi:
--   1. Status baru di tabel loans: 'menunggu_pengambilan', 'kedaluwarsa'
--   2. admin_id, borrowed_at, due_at boleh NULL (belum diproses petugas)
--   3. Kolom pickup_expires_at (batas pengambilan)
--   4. Contoh stok buku fisik (ubah sesuai koleksi aslinya)
-- =====================================================

USE smartlib_uns;

ALTER TABLE loans
  MODIFY admin_id    BIGINT UNSIGNED NULL,
  MODIFY status      ENUM('dipinjam', 'dikembalikan', 'menunggu_pengambilan', 'kedaluwarsa')
                     NOT NULL DEFAULT 'dipinjam',
  MODIFY borrowed_at DATE NULL,
  MODIFY due_at      DATE NULL;

SET @dbname = DATABASE();
SET @preparedStatement = (SELECT IF(
  (
    SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = @dbname
      AND TABLE_NAME = 'loans'
      AND COLUMN_NAME = 'pickup_expires_at'
  ) > 0,
  "SELECT 1",
  "ALTER TABLE loans ADD COLUMN pickup_expires_at DATETIME NULL AFTER returned_at, ADD INDEX idx_loans_pickup_expires (pickup_expires_at);"
));
PREPARE alterIfNotExists FROM @preparedStatement;
EXECUTE alterIfNotExists;
DEALLOCATE PREPARE alterIfNotExists;

-- Contoh stok untuk buku fisik (sesuai tampilan di PDF pengujian).
UPDATE books SET stock = 3 WHERE format = 'Fisik' AND title LIKE 'Merajut%';
UPDATE books SET stock = 2 WHERE format = 'Fisik' AND title LIKE 'Esok%';
UPDATE books SET stock = 0 WHERE format = 'Fisik' AND title LIKE 'Perpustakaan%Malam';
