# SmartLib UNS

Aplikasi perpustakaan dengan frontend React + Vite, API Node.js + Express, dan database MySQL/MariaDB.

## Kebutuhan

- Node.js
- MySQL atau MariaDB
- pnpm atau npm

## Menjalankan di komputer lokal

1. Instal dependensi proyek:

   ```bash
   pnpm install
   ```

   Jika menggunakan npm, jalankan `npm install`.

2. Buat database dan tabel dari skema SQL. Di Arch Linux dengan MariaDB:

   ```bash
   sudo mariadb < server/smartlib.sql
   ```

   Perintah ini menggunakan akun administratif MariaDB lokal. Untuk MySQL, gunakan `mysql < server/smartlib.sql` dengan akun yang memiliki izin membuat database dan tabel.

   Siapkan tabel akun admin dan pinjaman agar halaman anggota dapat memuat profil serta aktivitas dari database:

   ```bash
   sudo mariadb < server/admin.sql
   sudo mariadb < server/migrations/002_loans_and_fines.sql
   sudo mariadb < server/migrations/003_saved_books.sql
   ```

   Lalu jalankan migrasi permintaan pengambilan buku fisik (status `menunggu_pengambilan`, batas pengambilan, dan contoh stok) serta progres baca E-Book:

   ```bash
   sudo mariadb < server/migrations/004_pickup_requests.sql
   sudo mariadb < server/migrations/005_reading_progress.sql
   ```

   Untuk database lama yang belum memiliki kolom telepon dan data E-Book, jalankan juga migrasi `001_phone_and_ebook_details.sql` sebelum migrasi `002`. Jangan jalankan migrasi `001` pada database baru karena kolom tersebut sudah dibuat oleh skema utama.

3. Simpan file PDF E-Book di kolom `books.pdf_data` sebagai data biner. API menyajikannya melalui `/api/books/:id/pdf`; PDF hanya dapat dibaca untuk buku berformat `E-Book`.

4. Salin `.env.example` menjadi `.env`, lalu isi konfigurasi database. Atur `JWT_SECRET` dengan secret acak minimal 32 karakter; contohnya, buat dengan `openssl rand -hex 32`.

5. Jalankan API dan frontend di dua terminal:

   ```bash
   npm run api
   ```

   ```bash
   npm run dev
   ```

   Alternatifnya, jalankan script dengan `pnpm api` dan `pnpm dev`. Vite meneruskan request `/api` ke API di `http://localhost:3001`.

6. Periksa API dan koneksi database di `http://localhost:3001/api/health`.

7. Agar pendaftaran dan login dapat mengirim kode OTP, isi `SMTP_HOST`, `SMTP_PORT`,
   `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, dan `SMTP_FROM` di `.env`.
   Atur variabel yang sama pada environment deployment. Login memakai kode
   enam digit yang berlaku dua menit; pendaftaran dan login memakai kode yang
   hanya dapat dicoba tiga kali dan hanya dipakai satu kali. Tanpa konfigurasi
   SMTP, pendaftaran dan login tidak akan membuat sesi atau akun.

   Skema baru dari `server/smartlib.sql` sudah menyertakan tabel OTP terbaru.
   Untuk database lama yang sudah menjalankan migrasi `006_email_otp.sql`,
   jalankan pembaruan skema pendaftaran OTP:

   ```bash
   sudo mariadb < server/migrations/007_email_otp_registration.sql
   ```

   Jika database lama belum pernah memiliki tabel OTP, jalankan migrasi `006`
   terlebih dahulu, lalu `007`. Jangan jalankan `007` pada database baru yang
   dibuat dari skema terkini.

## Build frontend

```bash
npm run build
```

## Catatan konfigurasi

- Jangan commit `.env` atau memasukkan password dan secret asli ke Git. Gunakan `.env.example` sebagai template.
- File konfigurasi di `.figma/` dipakai oleh Figma Make dan sebagian diperlukan saat build.
