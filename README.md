# SmartLib UNS

Frontend React + Vite dengan API Node.js (Express) dan database MySQL.

## Menyiapkan MySQL

1. Buat database/tabel dan isi katalog awal dengan menjalankan `server/schema.sql` di MySQL.
2. Atur kredensial MySQL dan `JWT_SECRET` di `.env`. Ganti nilai placeholder; gunakan secret acak minimal 32 karakter.
3. Instal dependensi dengan `pnpm install`.
4. Jalankan API di satu terminal: `pnpm api`.
5. Jalankan frontend di terminal lain: `pnpm dev`.

Vite meneruskan request `/api` ke API pada `http://localhost:3001`. Periksa koneksi dengan membuka `/api/health` pada port API.
