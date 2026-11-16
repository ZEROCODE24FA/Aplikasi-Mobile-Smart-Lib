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

3. Salin `.env.example` menjadi `.env`, lalu isi konfigurasi database. Atur `JWT_SECRET` dengan secret acak minimal 32 karakter; contohnya, buat dengan `openssl rand -hex 32`.

4. Jalankan API dan frontend di dua terminal:

   ```bash
   npm run api
   ```

   ```bash
   npm run dev
   ```

   Alternatifnya, jalankan script dengan `pnpm api` dan `pnpm dev`. Vite meneruskan request `/api` ke API di `http://localhost:3001`.

5. Periksa API dan koneksi database di `http://localhost:3001/api/health`.

## Build frontend

```bash
npm run build
```

## Catatan konfigurasi

- Jangan commit `.env` atau memasukkan password dan secret asli ke Git. Gunakan `.env.example` sebagai template.
- File konfigurasi di `.figma/` dipakai oleh Figma Make dan sebagian diperlukan saat build, jadi jangan hapus.
- `AGENTS.md` dan `CLAUDE.md` berisi petunjuk untuk coding agent; keduanya tidak diperlukan untuk menjalankan aplikasi.
