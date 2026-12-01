-- =====================================================
-- SmartLib UNS — Data Contoh / Seed Data
-- 
-- Gunakan file ini jika ingin mengisi data contoh untuk
-- mencoba fitur-fitur peminjaman, keterlambatan, dan denda.
--
-- Cara menjalankan:
--   mysql -u root -p < server/seed.sql
-- =====================================================

USE smartlib_uns;

-- 1. Pastikan kolom stock di tabel books terisi nilai > 1 untuk testing
UPDATE books SET stock = 3 WHERE stock < 3;

-- 2. Tambah beberapa anggota contoh (jika belum ada)
-- Kata sandi default untuk semua akun contoh ini: "rahasia123"
-- Hash bcrypt dengan cost 12:
INSERT INTO users (full_name, email, library_card, phone, password_hash)
VALUES
  ('Rina Maharani', 'rina@mahasiswa.uns.ac.id', 'UNS-2301001', '081234567801', '$2b$12$aLcLdzycOFo3p6WuMkNo4.uAjMvwsWaaGeEyW.JzGvxqfgcekWt3O'),
  ('Dimas Prakoso', 'dimas@mahasiswa.uns.ac.id', 'UNS-2301002', '081234567802', '$2b$12$aLcLdzycOFo3p6WuMkNo4.uAjMvwsWaaGeEyW.JzGvxqfgcekWt3O'),
  ('Salsabila Putri', 'salsa@mahasiswa.uns.ac.id', 'UNS-2301003', '081234567803', '$2b$12$aLcLdzycOFo3p6WuMkNo4.uAjMvwsWaaGeEyW.JzGvxqfgcekWt3O'),
  ('Kevin Aditya', 'kevin@mahasiswa.uns.ac.id', 'UNS-2301004', '081234567804', '$2b$12$aLcLdzycOFo3p6WuMkNo4.uAjMvwsWaaGeEyW.JzGvxqfgcekWt3O'),
  ('Nadia Safitri', 'nadia@mahasiswa.uns.ac.id', 'UNS-2301005', '081234567805', '$2b$12$aLcLdzycOFo3p6WuMkNo4.uAjMvwsWaaGeEyW.JzGvxqfgcekWt3O')
ON DUPLICATE KEY UPDATE 
  full_name = VALUES(full_name),
  phone = VALUES(phone),
  password_hash = VALUES(password_hash);

-- 3. Pastikan ada minimal 1 admin agar relasi fk_loans_admin valid
-- Kata sandi default untuk akun admin ini: "admin123"
INSERT INTO admins (id, full_name, email, password_hash, is_active)
VALUES (1, 'Admin Perpustakaan', 'admin@uns.ac.id', '$2b$12$BzuGqsoDvUWAOWqaMbI2q.xUGjiqmdRaQr2MgbdZiA0PzbB2GHOAG', 1)
ON DUPLICATE KEY UPDATE id = id;

-- 4. Data contoh peminjaman (loans)
-- Masukkan record jika tabel loans masih kosong:
INSERT INTO loans (user_id, book_id, admin_id, status, borrowed_at, due_at, returned_at)
SELECT u.id, b.id, 1, 'dipinjam', DATE_SUB(CURRENT_DATE, INTERVAL 20 DAY), DATE_SUB(CURRENT_DATE, INTERVAL 6 DAY), NULL
FROM users u, books b
WHERE u.email = 'rina@mahasiswa.uns.ac.id' AND b.id = 1
AND NOT EXISTS (SELECT 1 FROM loans WHERE user_id = u.id AND book_id = b.id AND status = 'dipinjam')
LIMIT 1;

INSERT INTO loans (user_id, book_id, admin_id, status, borrowed_at, due_at, returned_at)
SELECT u.id, b.id, 1, 'dipinjam', DATE_SUB(CURRENT_DATE, INTERVAL 5 DAY), DATE_ADD(CURRENT_DATE, INTERVAL 9 DAY), NULL
FROM users u, books b
WHERE u.email = 'dimas@mahasiswa.uns.ac.id' AND b.id = 2
AND NOT EXISTS (SELECT 1 FROM loans WHERE user_id = u.id AND book_id = b.id AND status = 'dipinjam')
LIMIT 1;

-- Contoh peminjaman yang sudah selesai & kena denda
INSERT INTO loans (user_id, book_id, admin_id, status, borrowed_at, due_at, returned_at)
SELECT u.id, b.id, 1, 'dikembalikan', DATE_SUB(CURRENT_DATE, INTERVAL 30 DAY), DATE_SUB(CURRENT_DATE, INTERVAL 16 DAY), DATE_SUB(CURRENT_DATE, INTERVAL 12 DAY)
FROM users u, books b
WHERE u.email = 'kevin@mahasiswa.uns.ac.id' AND b.id = 3
AND NOT EXISTS (SELECT 1 FROM loans WHERE user_id = u.id AND book_id = b.id AND status = 'dikembalikan')
LIMIT 1;

-- 4. Contoh data denda untuk pinjaman di atas (telat 4 hari x 1000 = Rp 4.000)
INSERT INTO fines (loan_id, amount, status, paid_at)
SELECT l.id, 4000, 'belum_bayar', NULL
FROM loans l
WHERE l.status = 'dikembalikan' AND l.returned_at > l.due_at
AND NOT EXISTS (SELECT 1 FROM fines WHERE loan_id = l.id)
LIMIT 1;
