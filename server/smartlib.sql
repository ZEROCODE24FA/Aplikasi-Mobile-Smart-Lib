CREATE DATABASE IF NOT EXISTS smartlib_uns
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE smartlib_uns;

CREATE TABLE IF NOT EXISTS users (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(254) NOT NULL,
  library_card VARCHAR(40) NULL,
  password_hash VARCHAR(255) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY users_email_unique (email),
  UNIQUE KEY users_library_card_unique (library_card)
);

CREATE TABLE IF NOT EXISTS books (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  title VARCHAR(255) NOT NULL,
  author VARCHAR(160) NOT NULL,
  genre VARCHAR(80) NOT NULL,
  rating DECIMAL(2, 1) NOT NULL,
  format VARCHAR(40) NOT NULL,
  cover_class VARCHAR(80) NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY books_title_author_unique (title, author)
);

INSERT INTO books (title, author, genre, rating, format, cover_class)
VALUES
  ('Perpustakaan\nTengah\nMalam', 'Matt Haig', 'Fiksi', 4.8, 'Fisik', 'cover-midnight'),
  ('Tindakan\nKreatif', 'Rick Rubin', 'Pengembangan Diri', 4.7, 'Buku Elektronik', 'cover-creative'),
  ('Laut\nKetenangan', 'Emily St. John Mandel', 'Fiksi Ilmiah', 4.9, 'Buku Audio', 'cover-sea'),
  ('Merajut\nRumput Manis', 'Robin Wall Kimmerer', 'Sejarah', 4.6, 'Fisik', 'cover-grass'),
  ('Separuh yang\nHilang', 'Brit Bennett', 'Biografi', 4.8, 'Buku Elektronik', 'cover-vanish'),
  ('Esok,\ndan Esok,\ndan Esok', 'Gabrielle Zevin', 'Novel Grafis', 4.9, 'Fisik', 'cover-tomorrow')
ON DUPLICATE KEY UPDATE title = VALUES(title);
