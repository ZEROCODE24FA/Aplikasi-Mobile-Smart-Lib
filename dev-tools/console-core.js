// =====================================================
// SmartLib UNS — KONSOL TESTING (inti, khusus pengembangan/pengujian)
//
// Modul ini berisi seluruh rute konsol. Dipakai oleh dua "pembungkus":
//   - dev-tools/test-console.js  → server lokal (127.0.0.1:3010)
//   - dev-tools/console-online.js → dipasang di /dev-console pada server
//     utama (Vercel), dilindungi kata sandi dan hanya aktif lewat env.
//
// Modul ini TIDAK memeriksa keamanan sendiri: pembungkuslah yang
// bertanggung jawab (host lokal / kata sandi). Konsol ini bisa mengubah
// dan menghapus data pinjaman, denda, dan stok.
// =====================================================

import { hashPassword } from "../server/password-security.js"
import express from "express"
import jwt from "jsonwebtoken"
import mysql from "mysql2/promise"
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { pickupCode, pickupDeadline, toSqlDateTime } from "../server/pickups.js"

const here = path.dirname(fileURLToPath(import.meta.url))
// Harus sama dengan server/index.js dan server/admin-routes.js
const USER_AUDIENCE = "smartlib-user"
const ADMIN_AUDIENCE = "smartlib-admin"
const LOAN_DAYS = 14
const FINE_PER_DAY = 1000
const TEST_DOMAIN = "@test.local"
const OFFSET_FILE = path.join(here, ".time-offset.json")
const SNAPSHOT_FILE = path.join(here, ".snapshot.json")

// Diisi oleh createDevConsole(). Helper di bawah memakai variabel ini.
let pool
let jwtSecret
let storageMode = "file" // "file" (lokal) atau "db" (online / disk hanya-baca)

// ---------- helper tanggal (aritmetika murni, tanpa zona waktu) ----------
const pad = (n) => String(n).padStart(2, "0")
function todayStr() {
  const d = new Date()
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
function nowSql() {
  return toSqlDateTime(new Date())
}
function dayNum(s) {
  const [y, m, d] = s.split("-").map(Number)
  return Math.round(Date.UTC(y, m - 1, d) / 86400000)
}
function addDays(s, n) {
  const [y, m, d] = s.split("-").map(Number)
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10)
}
const isDate = (v) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v)

function normDateTime(v) {
  if (v === null || v === "") return null
  if (typeof v !== "string") throw httpError(400, "Format tanggal-waktu tidak valid.")
  const m = v.trim().replace("T", " ")
  if (/^\d{4}-\d{2}-\d{2}$/.test(m)) return `${m} 23:59:59`
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(m)) return `${m}:00`
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(m)) return m
  throw httpError(400, "Format tanggal-waktu harus YYYY-MM-DD atau YYYY-MM-DD HH:mm.")
}
function normDate(v) {
  if (v === null || v === "") return null
  if (!isDate(v)) throw httpError(400, "Format tanggal harus YYYY-MM-DD.")
  return v
}
function httpError(status, message) {
  const e = new Error(message)
  e.status = status
  return e
}

// ---------- penyimpanan offset waktu & snapshot ----------
// Lokal: file JSON di folder dev-tools. Online (Vercel): disk hanya-baca dan
// instance serverless bisa hilang kapan saja, jadi disimpan di tabel database
// supaya snapshot benar-benar bisa dipulihkan.
let stateTableReady = false
async function ensureStateTable() {
  if (stateTableReady) return
  await pool.query(
    `CREATE TABLE IF NOT EXISTS dev_console_state (
       k VARCHAR(40) NOT NULL PRIMARY KEY,
       v LONGTEXT NOT NULL,
       updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
     )`,
  )
  stateTableReady = true
}
const STATE_FILES = { offset: OFFSET_FILE, snapshot: SNAPSHOT_FILE }

async function readState(key) {
  try {
    if (storageMode === "db") {
      await ensureStateTable()
      const [rows] = await pool.query("SELECT v FROM dev_console_state WHERE k = ?", [key])
      return rows[0] ? JSON.parse(rows[0].v) : null
    }
    return JSON.parse(fs.readFileSync(STATE_FILES[key], "utf8"))
  } catch {
    return null
  }
}
async function writeState(key, value) {
  const text = JSON.stringify(value)
  if (storageMode === "db") {
    await ensureStateTable()
    await pool.query(
      "INSERT INTO dev_console_state (k, v) VALUES (?, ?) ON DUPLICATE KEY UPDATE v = VALUES(v)",
      [key, text],
    )
    return
  }
  fs.writeFileSync(STATE_FILES[key], text)
}
async function readOffset() {
  return Number((await readState("offset"))?.days) || 0
}
async function writeOffset(days) {
  await writeState("offset", { days })
}

// ---------- helper database ----------
async function tx(fn) {
  const conn = await pool.getConnection()
  try {
    await conn.beginTransaction()
    const result = await fn(conn)
    await conn.commit()
    return result
  } catch (e) {
    await conn.rollback().catch(() => {})
    throw e
  } finally {
    conn.release()
  }
}
async function firstAdminId(db) {
  const [rows] = await db.query(
    "SELECT id FROM admins WHERE is_active = 1 ORDER BY id LIMIT 1",
  )
  return rows[0]?.id ?? null
}
async function getLoan(db, id) {
  const [rows] = await db.query("SELECT * FROM loans WHERE id = ? LIMIT 1", [id])
  if (!rows[0]) throw httpError(404, `Peminjaman #${id} tidak ditemukan.`)
  return rows[0]
}

// Hitung ulang denda dari returned_at vs due_at (Rp 1.000 / hari telat).
async function recalcFine(db, loanId) {
  const loan = await getLoan(db, loanId)
  if (!loan.returned_at || !loan.due_at) return null
  const late = dayNum(loan.returned_at) - dayNum(loan.due_at)
  if (late > 0) {
    await db.query(
      `INSERT INTO fines (loan_id, amount, status) VALUES (?, ?, 'belum_bayar')
       ON DUPLICATE KEY UPDATE amount = VALUES(amount)`,
      [loanId, late * FINE_PER_DAY],
    )
    return { daysLate: late, amount: late * FINE_PER_DAY }
  }
  await db.query("DELETE FROM fines WHERE loan_id = ?", [loanId])
  return null
}

// Ubah peminjaman secara bebas. Status baru otomatis merapikan kolom lain,
// lalu nilai eksplisit dari `patch` menimpa.
async function applyLoanPatch(db, loanId, patch) {
  const loan = await getLoan(db, loanId)
  const today = todayStr()
  const set = {}

  if (patch.status !== undefined) {
    const allowed = ["dipinjam", "dikembalikan", "menunggu_pengambilan", "kedaluwarsa"]
    if (!allowed.includes(patch.status)) throw httpError(400, "Status tidak dikenal.")
    set.status = patch.status
    const adminId = loan.admin_id ?? (await firstAdminId(db))

    if (patch.status === "dipinjam") {
      set.borrowed_at = loan.borrowed_at ?? today
      set.due_at = loan.due_at ?? addDays(set.borrowed_at, LOAN_DAYS)
      set.returned_at = null
      set.pickup_expires_at = null
      set.admin_id = adminId
    } else if (patch.status === "dikembalikan") {
      set.borrowed_at = loan.borrowed_at ?? today
      set.due_at = loan.due_at ?? addDays(set.borrowed_at, LOAN_DAYS)
      set.returned_at = loan.returned_at ?? today
      set.pickup_expires_at = null
      set.admin_id = adminId
    } else if (patch.status === "menunggu_pengambilan") {
      set.borrowed_at = null
      set.due_at = null
      set.returned_at = null
      set.pickup_expires_at = loan.pickup_expires_at ?? toSqlDateTime(pickupDeadline())
    } else {
      // kedaluwarsa
      set.borrowed_at = null
      set.due_at = null
      set.returned_at = null
    }
  }

  if ("borrowedAt" in patch) set.borrowed_at = normDate(patch.borrowedAt)
  if ("dueAt" in patch) set.due_at = normDate(patch.dueAt)
  if ("returnedAt" in patch) set.returned_at = normDate(patch.returnedAt)
  if ("pickupExpiresAt" in patch) set.pickup_expires_at = normDateTime(patch.pickupExpiresAt)

  const keys = Object.keys(set)
  if (keys.length) {
    await db.query(
      `UPDATE loans SET ${keys.map((k) => `${k} = ?`).join(", ")} WHERE id = ?`,
      [...keys.map((k) => set[k]), loanId],
    )
  }

  // Denda hanya relevan untuk pinjaman yang sudah dikembalikan.
  const after = await getLoan(db, loanId)
  if (after.status === "dikembalikan") await recalcFine(db, loanId)
  else await db.query("DELETE FROM fines WHERE loan_id = ?", [loanId])
}

async function createLoan(db, { userId, bookId, status, borrowedAt, dueAt, returnedAt, pickupExpiresAt, adminId }) {
  const today = todayStr()
  let b = borrowedAt ?? null
  let d = dueAt ?? null
  let r = returnedAt ?? null
  let p = pickupExpiresAt ?? null
  if (status === "menunggu_pengambilan") {
    p = p ?? toSqlDateTime(pickupDeadline())
    b = d = r = null
  } else {
    b = b ?? today
    d = d ?? addDays(b, LOAN_DAYS)
    if (status === "dikembalikan") r = r ?? today
    else r = null
    p = null
  }
  const [res] = await db.query(
    `INSERT INTO loans (user_id, book_id, admin_id, status, borrowed_at, due_at, returned_at, pickup_expires_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [userId, bookId, status === "menunggu_pengambilan" ? null : adminId ?? (await firstAdminId(db)), status, b, d, r, p],
  )
  if (status === "dikembalikan") await recalcFine(db, res.insertId)
  return res.insertId
}

function makeToken(role, id, ttl = "24h") {
  return jwt.sign({ sub: String(id), role }, jwtSecret, {
    algorithm: "HS256",
    audience: role === "admin" ? ADMIN_AUDIENCE : USER_AUDIENCE,
    expiresIn: ttl,
  })
}

// =====================================================
// Express
// =====================================================
// Router ini dipasang oleh pembungkus (lokal atau online).
const app = express.Router()
app.use(express.json({ limit: "1mb" }))

// Perlindungan CSRF: semua request selain GET wajib membawa header khusus.
// Browser tidak bisa mengirim header ini dari situs lain tanpa izin CORS.
app.use((req, res, next) => {
  if (req.method !== "GET" && req.headers["x-dev-console"] !== "1") {
    return res.status(403).json({ message: "Header X-Dev-Console wajib." })
  }
  next()
})

const route = (fn) => async (req, res) => {
  try {
    res.json((await fn(req, res)) ?? { ok: true })
  } catch (e) {
    if (!e.status) console.error(e)
    res.status(e.status || 500).json({ message: e.message || "Terjadi kesalahan." })
  }
}

app.get("/", (_req, res) => {
  res.sendFile(path.join(here, "test-console.html"))
})

// ---------- STATE ----------
app.get(
  "/api/state",
  route(async () => {
    const [users] = await pool.query(
      "SELECT id, full_name, email, phone, library_card FROM users ORDER BY id",
    )
    const [admins] = await pool.query(
      "SELECT id, full_name, email, is_active FROM admins ORDER BY id",
    )
    const [books] = await pool.query(
      `SELECT b.id, b.title, b.format, b.stock,
              COUNT(l.id) AS held
         FROM books b
         LEFT JOIN loans l ON l.book_id = b.id
              AND l.status IN ('dipinjam', 'menunggu_pengambilan')
        GROUP BY b.id ORDER BY b.id`,
    )
    const [loans] = await pool.query(
      `SELECT l.id, l.user_id, l.book_id, l.admin_id, l.status,
              l.borrowed_at, l.due_at, l.returned_at, l.pickup_expires_at,
              u.full_name AS user_name, u.library_card,
              b.title AS book_title, b.format AS book_format,
              f.id AS fine_id, f.amount AS fine_amount, f.status AS fine_status
         FROM loans l
         JOIN users u ON u.id = l.user_id
         JOIN books b ON b.id = l.book_id
         LEFT JOIN fines f ON f.loan_id = l.id
        ORDER BY l.id DESC LIMIT 300`,
    )
    const savedSnapshot = await readState("snapshot")
    const snapshotAt = savedSnapshot ? savedSnapshot.savedAt : null
    return {
      today: todayStr(),
      now: nowSql(),
      offsetDays: await readOffset(),
      snapshotAt,
      users,
      admins,
      books: books.map((b) => ({ ...b, stock: Number(b.stock), held: Number(b.held) })),
      loans: loans.map((l) => ({ ...l, code: pickupCode(l.id) })),
    }
  }),
)

// ---------- MASUK SEBAGAI (token untuk aplikasi asli) ----------
app.post(
  "/api/token",
  route(async (req) => {
    const role = req.body?.role === "admin" ? "admin" : "user"
    const id = Number(req.body?.id)
    const table = role === "admin" ? "admins" : "users"
    const [rows] = await pool.query(`SELECT id FROM ${table} WHERE id = ? LIMIT 1`, [id])
    if (!rows[0]) throw httpError(404, "Akun tidak ditemukan.")
    const token = makeToken(role, id)
    const snippet =
      role === "admin"
        ? `sessionStorage.removeItem('smartlib_admin_token');localStorage.setItem('smartlib_admin_token','${token}');location.href='/admin.html'`
        : `sessionStorage.removeItem('smartlib-token');localStorage.setItem('smartlib-token','${token}');location.href='/'`
    return { token, snippet }
  }),
)

// ---------- MESIN WAKTU ----------
// days > 0 = maju (tanggal data digeser MUNDUR, seolah N hari berlalu).
// days < 0 = mundur. Tanpa loanId = semua peminjaman + denda.
app.post(
  "/api/time/shift",
  route(async (req) => {
    const days = Math.trunc(Number(req.body?.days))
    if (!Number.isFinite(days) || days === 0 || Math.abs(days) > 3650) {
      throw httpError(400, "Jumlah hari harus bilangan bulat selain 0 (maks 3650).")
    }
    const loanId = req.body?.loanId ? Number(req.body.loanId) : null
    const cols = ["borrowed_at", "due_at", "returned_at", "pickup_expires_at"]
    const setSql = cols.map((c) => `${c} = DATE_SUB(${c}, INTERVAL ? DAY)`).join(", ")
    const params = cols.map(() => days)

    await tx(async (conn) => {
      if (loanId) {
        await getLoan(conn, loanId)
        await conn.query(`UPDATE loans SET ${setSql} WHERE id = ?`, [...params, loanId])
        await conn.query(
          "UPDATE fines SET paid_at = DATE_SUB(paid_at, INTERVAL ? DAY) WHERE loan_id = ?",
          [days, loanId],
        )
      } else {
        await conn.query(`UPDATE loans SET ${setSql}`, params)
        await conn.query("UPDATE fines SET paid_at = DATE_SUB(paid_at, INTERVAL ? DAY)", [days])
      }
    })
    if (!loanId) await writeOffset((await readOffset()) + days)
    return { message: `${loanId ? `Peminjaman #${loanId}` : "Semua data"} digeser ${days > 0 ? "maju" : "mundur"} ${Math.abs(days)} hari.` }
  }),
)

// ---------- UBAH PEMINJAMAN ----------
app.post(
  "/api/loans/:id/update",
  route(async (req) => {
    const id = Number(req.params.id)
    await tx((conn) => applyLoanPatch(conn, id, req.body || {}))
    return { message: `Peminjaman #${id} diperbarui.` }
  }),
)

app.post(
  "/api/loans/:id/quick",
  route(async (req) => {
    const id = Number(req.params.id)
    const action = req.body?.action
    const n = Math.max(0, Math.trunc(Number(req.body?.n) || 0))
    const today = todayStr()

    await tx(async (conn) => {
      const loan = await getLoan(conn, id)
      switch (action) {
        case "due-in": // jatuh tempo N hari lagi
          await applyLoanPatch(conn, id, {
            status: "dipinjam",
            dueAt: addDays(today, n),
            borrowedAt: addDays(today, n - LOAN_DAYS),
          })
          break
        case "overdue": // terlambat N hari
          await applyLoanPatch(conn, id, {
            status: "dipinjam",
            dueAt: addDays(today, -n),
            borrowedAt: addDays(today, -n - LOAN_DAYS),
          })
          break
        case "expire-now": // permintaan lewat batas ambil
          await applyLoanPatch(conn, id, {
            status: "menunggu_pengambilan",
            pickupExpiresAt: toSqlDateTime(new Date(Date.now() - 3600 * 1000)),
          })
          break
        case "mark-expired":
          await applyLoanPatch(conn, id, { status: "kedaluwarsa" })
          break
        case "return-today":
          await applyLoanPatch(conn, id, { status: "dikembalikan", returnedAt: today })
          break
        case "return-late": // dikembalikan terlambat N hari (denda terhitung)
          await applyLoanPatch(conn, id, {
            status: "dikembalikan",
            dueAt: addDays(today, -n),
            borrowedAt: addDays(today, -n - LOAN_DAYS),
            returnedAt: today,
          })
          break
        case "recalc-fine":
          await recalcFine(conn, id)
          break
        default:
          throw httpError(400, "Aksi cepat tidak dikenal.")
      }
      void loan
    })
    return { message: `Aksi "${action}" diterapkan pada peminjaman #${id}.` }
  }),
)

app.delete(
  "/api/loans/:id",
  route(async (req) => {
    const id = Number(req.params.id)
    await pool.query("DELETE FROM loans WHERE id = ?", [id]) // denda ikut terhapus (CASCADE)
    return { message: `Peminjaman #${id} dihapus.` }
  }),
)

// ---------- AKSI SEBAGAI USER ----------
app.post(
  "/api/as-user",
  route(async (req) => {
    const { action, userId, bookId, ignoreStock, ignoreDuplicate, pickupExpiresAt } = req.body || {}
    const uid = Number(userId)
    const bid = Number(bookId)
    const [u] = await pool.query("SELECT id FROM users WHERE id = ?", [uid])
    if (!u[0]) throw httpError(404, "User tidak ditemukan.")

    if (action === "pickup-request") {
      return tx(async (conn) => {
        const [books] = await conn.query(
          "SELECT id, title, format, stock FROM books WHERE id = ? FOR UPDATE",
          [bid],
        )
        const book = books[0]
        if (!book) throw httpError(404, "Buku tidak ditemukan.")
        if (book.format !== "Fisik") throw httpError(400, "Permintaan pengambilan hanya untuk buku fisik.")

        if (!ignoreDuplicate) {
          const [dup] = await conn.query(
            `SELECT id FROM loans WHERE user_id = ? AND book_id = ?
               AND status IN ('dipinjam', 'menunggu_pengambilan') LIMIT 1`,
            [uid, bid],
          )
          if (dup[0]) throw httpError(409, "User sudah punya permintaan/pinjaman aktif untuk buku ini (centang 'abaikan duplikat' untuk menembus).")
        }
        if (!ignoreStock) {
          const [c] = await conn.query(
            "SELECT COUNT(*) AS n FROM loans WHERE book_id = ? AND status IN ('dipinjam', 'menunggu_pengambilan')",
            [bid],
          )
          if (Number(book.stock) - Number(c[0].n) <= 0) throw httpError(409, "Stok habis (centang 'abaikan stok' untuk menembus).")
        }
        const id = await createLoan(conn, {
          userId: uid,
          bookId: bid,
          status: "menunggu_pengambilan",
          pickupExpiresAt: pickupExpiresAt ? normDateTime(pickupExpiresAt) : null,
        })
        return { message: `Permintaan dibuat. Kode: ${pickupCode(id)}`, loanId: id }
      })
    }
    if (action === "save") {
      await pool.query("INSERT IGNORE INTO saved_books (user_id, book_id) VALUES (?, ?)", [uid, bid])
      return { message: "Buku disimpan ke rak user." }
    }
    if (action === "unsave") {
      await pool.query("DELETE FROM saved_books WHERE user_id = ? AND book_id = ?", [uid, bid])
      return { message: "Buku dihapus dari rak user." }
    }
    throw httpError(400, "Aksi user tidak dikenal.")
  }),
)

// ---------- AKSI SEBAGAI ADMIN ----------
app.post(
  "/api/as-admin",
  route(async (req) => {
    const b = req.body || {}
    const date = b.date ? normDate(b.date) : todayStr()
    const adminId = b.adminId ? Number(b.adminId) : await firstAdminId(pool)

    switch (b.action) {
      case "confirm-pickup": {
        const id = Number(b.loanId)
        await tx(async (conn) => {
          await getLoan(conn, id)
          await applyLoanPatch(conn, id, {
            status: "dipinjam",
            borrowedAt: date,
            dueAt: b.dueAt ? normDate(b.dueAt) : addDays(date, LOAN_DAYS),
            returnedAt: null,
            pickupExpiresAt: null,
          })
          await conn.query("UPDATE loans SET admin_id = ? WHERE id = ?", [adminId, id])
        })
        return { message: `Permintaan #${id} dikonfirmasi diambil pada ${date}.` }
      }
      case "borrow": {
        const id = await tx(async (conn) => {
          const [books] = await conn.query("SELECT id, stock FROM books WHERE id = ? FOR UPDATE", [Number(b.bookId)])
          if (!books[0]) throw httpError(404, "Buku tidak ditemukan.")
          if (!b.ignoreStock) {
            const [c] = await conn.query(
              "SELECT COUNT(*) AS n FROM loans WHERE book_id = ? AND status IN ('dipinjam', 'menunggu_pengambilan')",
              [Number(b.bookId)],
            )
            if (Number(books[0].stock) - Number(c[0].n) <= 0) throw httpError(409, "Stok habis (centang 'abaikan stok').")
          }
          return createLoan(conn, {
            userId: Number(b.userId),
            bookId: Number(b.bookId),
            status: "dipinjam",
            borrowedAt: date,
            dueAt: b.dueAt ? normDate(b.dueAt) : addDays(date, LOAN_DAYS),
            adminId,
          })
        })
        return { message: `Peminjaman #${id} dibuat.`, loanId: id }
      }
      case "return": {
        const id = Number(b.loanId)
        await tx(async (conn) => {
          await getLoan(conn, id)
          await applyLoanPatch(conn, id, { status: "dikembalikan", returnedAt: date })
        })
        const [f] = await pool.query("SELECT amount FROM fines WHERE loan_id = ?", [id])
        return {
          message: f[0]
            ? `Dikembalikan ${date}. Denda Rp ${Number(f[0].amount).toLocaleString("id-ID")} dibuat.`
            : `Dikembalikan ${date}. Tepat waktu, tanpa denda.`,
        }
      }
      case "pay-fine": {
        const id = Number(b.fineId)
        const paid = b.paid !== false
        const [r] = await pool.query(
          "UPDATE fines SET status = ?, paid_at = ? WHERE id = ?",
          [paid ? "lunas" : "belum_bayar", paid ? date : null, id],
        )
        if (!r.affectedRows) throw httpError(404, "Denda tidak ditemukan.")
        return { message: paid ? `Denda #${id} ditandai lunas (${date}).` : `Denda #${id} dikembalikan ke belum bayar.` }
      }
      case "set-fine": {
        const id = Number(b.fineId)
        const amount = Math.max(0, Math.trunc(Number(b.amount)))
        await pool.query("UPDATE fines SET amount = ? WHERE id = ?", [amount, id])
        return { message: `Nominal denda #${id} menjadi Rp ${amount.toLocaleString("id-ID")}.` }
      }
      case "stock": {
        const id = Number(b.bookId)
        if (b.delta !== undefined) {
          await pool.query("UPDATE books SET stock = GREATEST(CAST(stock AS SIGNED) + ?, 0) WHERE id = ?", [Math.trunc(Number(b.delta)), id])
        } else {
          await pool.query("UPDATE books SET stock = ? WHERE id = ?", [Math.max(0, Math.trunc(Number(b.stock))), id])
        }
        return { message: "Stok diperbarui." }
      }
      case "create-user": {
        const email = String(b.email || "").trim().toLowerCase()
        const name = String(b.name || "").trim()
        if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw httpError(400, "Nama dan email valid wajib diisi.")
                const hash = await hashPassword(String(b.password || "test1234"))
        const [r] = await pool.query(
          "INSERT INTO users (full_name, email, phone, library_card, password_hash) VALUES (?, ?, ?, ?, ?)",
          [name, email, String(b.phone || "081234567890"), b.libraryCard || null, hash],
        )
        return { message: `User #${r.insertId} dibuat (kata sandi: ${b.password || "test1234"}).` }
      }
      case "delete-user": {
        const id = Number(b.userId)
        await tx(async (conn) => {
          await conn.query("DELETE FROM loans WHERE user_id = ?", [id])
          await conn.query("DELETE FROM users WHERE id = ?", [id])
        })
        return { message: `User #${id} beserta pinjamannya dihapus.` }
      }
      default:
        throw httpError(400, "Aksi admin tidak dikenal.")
    }
  }),
)

// ---------- SKENARIO & SNAPSHOT ----------
async function clearTestData(conn) {
  const [ids] = await conn.query("SELECT id FROM users WHERE email LIKE ?", [`%${TEST_DOMAIN}`])
  const list = ids.map((r) => r.id)
  if (list.length) {
    await conn.query("DELETE FROM loans WHERE user_id IN (?)", [list])
    await conn.query("DELETE FROM users WHERE id IN (?)", [list])
  }
  return list.length
}

app.post(
  "/api/scenario/seed",
  route(async () => {
    return tx(async (conn) => {
      await clearTestData(conn)
      const [books] = await conn.query("SELECT id FROM books WHERE format = 'Fisik' ORDER BY id")
      if (!books.length) throw httpError(400, "Tidak ada buku fisik di database.")
      const pick = (i) => books[i % books.length].id
            const hash = await hashPassword("test1234")
      const [u] = await conn.query(
        "INSERT INTO users (full_name, email, phone, library_card, password_hash) VALUES (?, ?, ?, ?, ?)",
        ["Penguji Satu", `penguji1${TEST_DOMAIN}`, "081200000001", "TEST-0001", hash],
      )
      const userId = u.insertId
      const today = todayStr()
      const adminId = await firstAdminId(conn)
      const mk = (i, extra) => createLoan(conn, { userId, bookId: pick(i), adminId, ...extra })

      await mk(0, { status: "menunggu_pengambilan" })
      await mk(1, { status: "dipinjam", borrowedAt: addDays(today, -9), dueAt: addDays(today, 5) })
      await mk(2, { status: "dipinjam", borrowedAt: addDays(today, -14), dueAt: today })
      await mk(3, { status: "dipinjam", borrowedAt: addDays(today, -17), dueAt: addDays(today, -3) })
      await mk(4, { status: "dikembalikan", borrowedAt: addDays(today, -20), dueAt: addDays(today, -6), returnedAt: addDays(today, -8) })
      await mk(5, { status: "dikembalikan", borrowedAt: addDays(today, -30), dueAt: addDays(today, -16), returnedAt: addDays(today, -12) })
      return {
        message: `Skenario dibuat. Login user: penguji1${TEST_DOMAIN} / test1234 (6 peminjaman berbagai status, ada yang terlambat & ada denda).`,
      }
    })
  }),
)

app.post(
  "/api/scenario/clear",
  route(async () => {
    const n = await tx((conn) => clearTestData(conn))
    return { message: `${n} user uji (@test.local) beserta pinjamannya dihapus.` }
  }),
)

app.post(
  "/api/snapshot/save",
  route(async () => {
    const [loans] = await pool.query("SELECT * FROM loans ORDER BY id")
    const [fines] = await pool.query("SELECT * FROM fines ORDER BY id")
    const [books] = await pool.query("SELECT id, stock FROM books")
    const savedAt = nowSql()
    await writeState("snapshot", {
      savedAt,
      offsetDays: await readOffset(),
      loans,
      fines,
      books,
    })
    return { message: `Snapshot disimpan (${loans.length} pinjaman, ${fines.length} denda).` }
  }),
)

app.post(
  "/api/snapshot/restore",
  route(async () => {
    const snap = await readState("snapshot")
    if (!snap) throw httpError(404, "Belum ada snapshot. Simpan dulu.")
    await tx(async (conn) => {
      await conn.query("DELETE FROM fines")
      await conn.query("DELETE FROM loans")
      const lc = ["id", "user_id", "book_id", "admin_id", "status", "borrowed_at", "due_at", "returned_at", "pickup_expires_at", "created_at"]
      for (const l of snap.loans) {
        await conn.query(`INSERT INTO loans (${lc.join(", ")}) VALUES (?)`, [lc.map((c) => l[c] ?? null)])
      }
      const fc = ["id", "loan_id", "amount", "status", "paid_at", "created_at"]
      for (const f of snap.fines) {
        await conn.query(`INSERT INTO fines (${fc.join(", ")}) VALUES (?)`, [fc.map((c) => f[c] ?? null)])
      }
      for (const b of snap.books) {
        await conn.query("UPDATE books SET stock = ? WHERE id = ?", [b.stock, b.id])
      }
    })
    await writeOffset(snap.offsetDays || 0)
    return { message: `Snapshot ${snap.savedAt} dipulihkan.` }
  }),
)

// Dipanggil oleh pembungkus. Mengembalikan Router Express siap pasang.
//   dbConfig   → konfigurasi mysql2 (sebaiknya dateStrings: true)
//   jwtSecret  → sama dengan JWT_SECRET aplikasi (untuk token "masuk sebagai")
//   storage    → "file" (lokal) atau "db" (online)
export function createDevConsole({ dbConfig, jwtSecret: secret, storage = "file" }) {
  if (!secret || secret.length < 32) {
    throw new Error("JWT_SECRET belum diisi (minimal 32 karakter).")
  }
  pool = mysql.createPool({ dateStrings: true, ...dbConfig })
  jwtSecret = secret
  storageMode = storage
  return app
}
