# Catatan perbaikan (sesuai PDF pengujian)

Jalankan sekali: `sudo mariadb < server/migrations/004_pickup_requests.sql`, lalu restart `npm run api` dan `npm run dev`.

| Item PDF | Perbaikan | File |
|---|---|---|
| 1-3 permintaan pengambilan & stok | Permintaan kini disimpan ke database (sebelumnya hanya state di browser). Stok ter-booking dan katalog menampilkan stok asli, bukan pratinjau "3". | server/user-routes.js, server/index.js, server/pickups.js, migrations/004, src/App.tsx |
| 4 Rak Saya | Tidak berubah, buku yang diminta memang tidak masuk rak. Daftar pinjaman anggota hanya menampilkan dipinjam/dikembalikan. | server/user-routes.js |
| 5 tabel admin | Tab baru "Menunggu diambil" + tombol "Konfirmasi diambil". | src/admin/dashboard/LoansPage.tsx, src/admin/data.ts, server/admin-loans.js |
| 6 permintaan kedua ditolak | Ditolak di server (409), dikunci dengan transaksi. | server/user-routes.js |
| 7 stok habis | Contoh stok 0 untuk "Perpustakaan Tengah Malam". | migrations/004 |
| 8-17 e-book | Sudah sesuai: tanpa stok/batas/jatuh tempo, wajib login (dicek di server). Ditambah: /api/books tidak lagi mengirim stok untuk e-book. | server/index.js |
| 18 jam layanan | Satu sumber data. Footer tidak lagi "hingga 20.00"; badge buka/tutup dihitung dari jam sekarang. | src/library-config.ts, src/App.tsx, src/index.css |
| Bug tambahan | Tab admin "sedang dipinjam" memanggil `?status=dipinjam?page=1` sehingga filter tidak berlaku. Diperbaiki. | src/admin/data.ts |
