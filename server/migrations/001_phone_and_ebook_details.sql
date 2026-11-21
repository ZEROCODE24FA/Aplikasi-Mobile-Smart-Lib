USE smartlib_uns;

ALTER TABLE users
  ADD COLUMN phone VARCHAR(24) NULL AFTER email;

ALTER TABLE books
  ADD COLUMN synopsis TEXT NULL,
  ADD COLUMN pdf_data LONGBLOB NULL;

UPDATE books
SET format = 'E-Book'
WHERE format = 'Buku Elektronik';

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
