// Entry point serverless untuk Vercel.
// Semua request /api/* diarahkan ke sini oleh vercel.json,
// lalu ditangani oleh aplikasi Express yang sama dengan yang dipakai lokal.
export { default } from "../server/index.js"
