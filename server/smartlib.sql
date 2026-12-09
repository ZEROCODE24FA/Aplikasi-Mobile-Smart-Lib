CREATE DATABASE IF NOT EXISTS smartlib_uns
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE smartlib_uns;

CREATE TABLE IF NOT EXISTS users (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(254) NOT NULL,
  phone VARCHAR(24) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY users_email_unique (email)
);

CREATE TABLE IF NOT EXISTS email_otp_challenges (
  challenge_id CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  purpose VARCHAR(16) NOT NULL,
  user_id BIGINT UNSIGNED NULL,
  registration_full_name VARCHAR(120) NULL,
  registration_email VARCHAR(254) NULL,
  registration_phone VARCHAR(24) NULL,
  registration_password_hash VARCHAR(255) NULL,
  code_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  expires_at DATETIME NOT NULL,
  attempts TINYINT UNSIGNED NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (challenge_id),
  KEY email_otp_challenges_user_id (user_id),
  KEY email_otp_challenges_registration_email (registration_email),
  KEY email_otp_challenges_expires_at (expires_at),
  CONSTRAINT fk_email_otp_challenges_user
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS books (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  title VARCHAR(255) NOT NULL,
  author VARCHAR(160) NOT NULL,
  genre VARCHAR(80) NOT NULL,
  rating DECIMAL(2, 1) NOT NULL,
  format VARCHAR(40) NOT NULL,
  cover_class VARCHAR(80) NOT NULL,
  synopsis TEXT NOT NULL,
  pdf_data LONGBLOB NULL,
  PRIMARY KEY (id),
  UNIQUE KEY books_title_author_unique (title, author)
);

CREATE TABLE IF NOT EXISTS saved_books (
  user_id BIGINT UNSIGNED NOT NULL,
  book_id BIGINT UNSIGNED NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, book_id),
  CONSTRAINT fk_saved_books_user
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_saved_books_book
    FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE
);

INSERT INTO books (title, author, genre, rating, format, cover_class, synopsis)
VALUES
  ('Perpustakaan\nTengah\nMalam', 'Matt Haig', 'Fiksi', 4.8, 'Fisik', 'cover-midnight', 'Nora Seed berada di antara hidup dan mati, lalu menemukan perpustakaan yang memberinya kesempatan mencoba berbagai kemungkinan hidup.'),
  ('Tindakan\nKreatif', 'Rick Rubin', 'Pengembangan Diri', 4.7, 'E-Book', 'cover-creative', 'Rick Rubin membagikan pandangannya tentang proses kreatif, kepekaan, dan cara membuka ruang bagi gagasan untuk tumbuh.'),
  ('Merajut\nRumput Manis', 'Robin Wall Kimmerer', 'Sejarah', 4.6, 'Fisik', 'cover-grass', 'Robin Wall Kimmerer merangkai pengetahuan botani dan kebijaksanaan masyarakat adat untuk mengajak pembaca membangun hubungan yang lebih baik dengan alam.'),
  ('Separuh yang\nHilang', 'Brit Bennett', 'Biografi', 4.8, 'E-Book', 'cover-vanish', 'Sepasang saudari kembar memilih jalan hidup yang berbeda; kisah mereka menelusuri keluarga, identitas, dan rahasia yang bertahan lintas generasi.'),
  ('Esok,\ndan Esok,\ndan Esok', 'Gabrielle Zevin', 'Novel Grafis', 4.9, 'Fisik', 'cover-tomorrow', 'Dua sahabat lama membangun karier dalam dunia gim, sambil menghadapi perubahan persahabatan, kehilangan, dan proses berkarya bersama.')
ON DUPLICATE KEY UPDATE title = VALUES(title);
