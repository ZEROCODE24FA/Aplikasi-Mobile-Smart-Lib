-- =====================================================
-- SmartLib UNS — Migrasi Database
--
-- Prasyarat:
--   1. server/smartlib.sql sudah dijalankan.
--   2. server/admin.sql sudah dijalankan.
--
-- Fungsi:
--   Melengkapi kolom users dan books.
--   Membuat tabel loans, fines, saved_books,
-- dan reading_progress.
--
-- Jalankan:
--   mysql -u root -p smartlib_uns < server/migrate.sql
-- =====================================================

USE smartlib_uns;

-- 1. Kolom tambahan untuk tabel users
SET @dbname = DATABASE();
SET @tablename = "users";

-- Phone
SET @columnname = "phone";
SET @preparedStatement = (SELECT IF(
  (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = @dbname AND TABLE_NAME = @tablename AND COLUMN_NAME = @columnname) > 0,
  "SELECT 1",
  "ALTER TABLE users ADD COLUMN phone VARCHAR(24) NULL AFTER email;"
));
PREPARE stmt FROM @preparedStatement; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- Library card (opsional)
SET @columnname = "library_card";
SET @preparedStatement = (SELECT IF(
  (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = @dbname AND TABLE_NAME = @tablename AND COLUMN_NAME = @columnname) > 0,
  "SELECT 1",
  "ALTER TABLE users ADD COLUMN library_card VARCHAR(40) NULL AFTER phone;"
));
PREPARE stmt FROM @preparedStatement; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- 2. Kolom tambahan untuk tabel books
SET @tablename = "books";

-- Stock
SET @columnname = "stock";
SET @preparedStatement = (SELECT IF(
  (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = @dbname AND TABLE_NAME = @tablename AND COLUMN_NAME = @columnname) > 0,
  "SELECT 1",
  "ALTER TABLE books ADD COLUMN stock INT UNSIGNED NOT NULL DEFAULT 1;"
));
PREPARE stmt FROM @preparedStatement; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- Synopsis
SET @columnname = "synopsis";
SET @preparedStatement = (SELECT IF(
  (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = @dbname AND TABLE_NAME = @tablename AND COLUMN_NAME = @columnname) > 0,
  "SELECT 1",
  "ALTER TABLE books ADD COLUMN synopsis TEXT NULL;"
));
PREPARE stmt FROM @preparedStatement; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- PDF Data (E-Book)
SET @columnname = "pdf_data";
SET @preparedStatement = (SELECT IF(
  (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = @dbname AND TABLE_NAME = @tablename AND COLUMN_NAME = @columnname) > 0,
  "SELECT 1",
  "ALTER TABLE books ADD COLUMN pdf_data LONGBLOB NULL;"
));
PREPARE stmt FROM @preparedStatement; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- Normalisasi format lama ke format baru Front-End: 'E-Book'
UPDATE books SET format = 'E-Book' WHERE format = 'Buku Elektronik';

-- Isi sinopsis buku awal jika masih kosong
UPDATE books
SET synopsis = CASE title
  WHEN 'Perpustakaan\nTengah\nMalam' THEN 'Nora Seed berada di antara hidup dan mati, lalu menemukan perpustakaan yang memberinya kesempatan mencoba berbagai kemungkinan hidup.'
  WHEN 'Tindakan\nKreatif' THEN 'Rick Rubin membagikan pandangannya tentang proses kreatif, kepekaan, dan cara membuka ruang bagi gagasan untuk tumbuh.'
  WHEN 'Laut\nKetenangan' THEN 'Kisah lintas waktu yang menghubungkan seorang penulis, penyelidikan aneh, dan perubahan besar dalam kehidupan manusia.'
  WHEN 'Merajut\nRumput Manis' THEN 'Robin Wall Kimmerer merangkai pengetahuan botani dan kebijaksanaan masyarakat adat untuk mengajak pembaca membangun hubungan yang lebih baik dengan alam.'
  WHEN 'Separuh yang\nHilang' THEN 'Sepasang saudari kembar memilih jalan hidup yang berbeda; kisah mereka menelusuri keluarga, identitas, dan rahasia yang bertahan lintas generasi.'
  WHEN 'Esok,\ndan Esok,\ndan Esok' THEN 'Dua sahabat lama membangun karier dalam dunia gim, sambil menghadapi perubahan persahabatan, kehilangan, dan proses berkarya bersama.'
  ELSE synopsis
END
WHERE synopsis IS NULL OR synopsis = '';

-- 3. Tabel peminjaman (loans)
CREATE TABLE IF NOT EXISTS loans (
  id                BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id           BIGINT UNSIGNED NOT NULL,
  book_id           BIGINT UNSIGNED NOT NULL,
  admin_id          BIGINT UNSIGNED NULL,
  status            ENUM('dipinjam', 'dikembalikan', 'menunggu_pengambilan', 'kedaluwarsa') NOT NULL DEFAULT 'dipinjam',
  borrowed_at       DATE        NULL,
  due_at            DATE        NULL,
  returned_at       DATE        NULL DEFAULT NULL,
  pickup_expires_at DATETIME    NULL DEFAULT NULL,
  created_at        TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP,

  PRIMARY KEY (id),

  CONSTRAINT fk_loans_user
    FOREIGN KEY (user_id)  REFERENCES users(id)  ON DELETE RESTRICT,
  CONSTRAINT fk_loans_book
    FOREIGN KEY (book_id)  REFERENCES books(id)  ON DELETE RESTRICT,
  CONSTRAINT fk_loans_admin
    FOREIGN KEY (admin_id) REFERENCES admins(id) ON DELETE RESTRICT,

  INDEX idx_loans_status         (status),
  INDEX idx_loans_due_at         (due_at),
  INDEX idx_loans_user_id        (user_id),
  INDEX idx_loans_book_id        (book_id),
  INDEX idx_loans_pickup_expires (pickup_expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Sinkronisasi bila tabel loans sudah dibuat dari versi migrate.sql lama
ALTER TABLE loans
  MODIFY admin_id    BIGINT UNSIGNED NULL,
  MODIFY status      ENUM('dipinjam', 'dikembalikan', 'menunggu_pengambilan', 'kedaluwarsa')
                     NOT NULL DEFAULT 'dipinjam',
  MODIFY borrowed_at DATE NULL,
  MODIFY due_at      DATE NULL;

SET @tablename = "loans";
SET @columnname = "pickup_expires_at";
SET @preparedStatement = (SELECT IF(
  (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = @dbname AND TABLE_NAME = @tablename AND COLUMN_NAME = @columnname) > 0,
  "SELECT 1",
  "ALTER TABLE loans ADD COLUMN pickup_expires_at DATETIME NULL AFTER returned_at, ADD INDEX idx_loans_pickup_expires (pickup_expires_at);"
));
PREPARE stmt FROM @preparedStatement; EXECUTE stmt; DEALLOCATE PREPARE stmt;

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



-- =====================================================
-- 5. Tabel saved books / rak buku pribadi User
-- =====================================================

CREATE TABLE IF NOT EXISTS saved_books (
  user_id BIGINT UNSIGNED NOT NULL,
  book_id BIGINT UNSIGNED NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

  PRIMARY KEY (user_id, book_id),

  CONSTRAINT fk_saved_books_user
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,

  CONSTRAINT fk_saved_books_book
    FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE

) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- =====================================================
-- 6. Tabel progres membaca E-Book User
-- =====================================================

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

SET @tablename = "reading_progress";
SET @columnname = "is_completed";
SET @preparedStatement = (SELECT IF(
  (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = @dbname AND TABLE_NAME = @tablename AND COLUMN_NAME = @columnname) > 0,
  "SELECT 1",
  "ALTER TABLE reading_progress ADD COLUMN is_completed TINYINT(1) NOT NULL DEFAULT 0 AFTER total_pages;"
));
PREPARE stmt FROM @preparedStatement; EXECUTE stmt; DEALLOCATE PREPARE stmt;