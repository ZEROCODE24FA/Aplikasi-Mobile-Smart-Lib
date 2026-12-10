// =====================================================
// SmartLib UNS — SQL Injection Prevention
//
// Isi file ini:
//   1. sqlInjectionGuard : middleware pemblokir input berpola SQL injection
//   2. Helper aman       : parsePagination, cleanSearch, likePattern,
//                          parseId, pickAllowed, assertSafeIdentifier
//
// Lapisan pertahanan utama TETAP query berparameter (tanda "?").
// File ini adalah lapisan tambahan (defense in depth).
//
// Mode lewat env SQLI_GUARD:
//   block (default) → request berpola SQLi ditolak 400 dan dicatat
//   log             → hanya dicatat, request tetap diteruskan
//   off             → guard mati (khusus demo/pengujian)
// =====================================================

import { logEvent } from "./activity-log.js"

// ---------- 1. Aturan deteksi ----------
const RULES = [
  { name: "union_select", re: /\bunion\b(?:\s+all)?\s+select\b/i },
  {
    name: "boolean_tautology",
    re: /\b(?:or|and)\b\s+['"]?(\w+)['"]?\s*=\s*['"]?\1/i,
  },
  {
    name: "boolean_numeric",
    re: /\b(?:or|and)\b\s+['"]?\d+['"]?\s*(?:=|<>|!=|<=|>=|<|>)\s*['"]?\d+/i,
  },
  { name: "quote_or_quote", re: /['"]\s*(?:or|and)\s*['"]/i },
  { name: "comment_after_quote", re: /['"`)]\s*(?:--(?:\s|$)|#|\/\*)/ },
  {
    name: "stacked_query",
    re: /;\s*(?:drop|delete|truncate|insert|update|alter|create|grant|select|exec|shutdown)\b/i,
  },
  {
    name: "time_or_error_function",
    re: /\b(?:sleep|benchmark|pg_sleep|load_file|extractvalue|updatexml)\s*\(|\bwaitfor\s+delay\b/i,
  },
  { name: "file_write", re: /\binto\s+(?:out|dump)file\b/i },
  { name: "schema_probe", re: /\binformation_schema\b|\bmysql\.user\b|@@(?:version|datadir|hostname)/i },
  { name: "null_byte", re: /\u0000|%00/ },
]

// Field yang tidak pernah masuk ke SQL (di-hash / dicek terpisah) dan boleh
// berisi simbol apa pun, mis. password "P@ss'--1#".
const SKIP_KEYS = /pass|token|otp|code|captcha|secret|authorization/i

function normalize(text) {
  let out = String(text)
  for (let i = 0; i < 2; i += 1) {
    if (!/%[0-9a-f]{2}/i.test(out)) break
    try {
      out = decodeURIComponent(out)
    } catch {
      break
    }
  }
  return out.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/\s+/g, " ")
}

export function detectSqlInjection(text) {
  const value = normalize(text)
  const hit = RULES.find((rule) => rule.re.test(value))
  return hit ? hit.name : null
}

// Telusuri semua string di objek. Mengembalikan { field, rule } pertama yang cocok.
function scan(value, path, depth = 0) {
  if (typeof value === "string") {
    const rule = detectSqlInjection(value)
    return rule ? { field: path, rule } : null
  }
  if (depth >= 4 || !value || typeof value !== "object" || Buffer.isBuffer(value)) return null
  for (const [key, item] of Object.entries(value)) {
    if (SKIP_KEYS.test(key)) continue
    const found = scan(item, path ? `${path}.${key}` : key, depth + 1)
    if (found) return found
  }
  return null
}

// Query string hanya boleh berisi string. Express 5 mengubah ?a=1&a=2 menjadi
// array, dan array/objek yang masuk ke pool.query() bisa membelokkan SQL.
function findNonStringQuery(query) {
  for (const [key, value] of Object.entries(query || {})) {
    if (typeof value !== "string") return key
  }
  return null
}

function reject(request, response, details) {
  const mode = (process.env.SQLI_GUARD || "block").toLowerCase()
  logEvent({
    level: "warn",
    type: "SUSPICIOUS_REQUEST",
    message: `SQL Injection Guard: ${details.rule} (${mode === "block" ? "diblokir" : "dicatat"})`,
    request,
    status: mode === "block" ? 400 : undefined,
    details: { guard: "sql_injection", mode, ...details },
  })
  if (mode !== "block") return false
  response.status(400).json({ message: "Permintaan ditolak: input tidak valid." })
  return true
}

// Pasang SETELAH express.json() dan activityMonitor, SEBELUM semua route.
export function sqlInjectionGuard(request, response, next) {
  const mode = (process.env.SQLI_GUARD || "block").toLowerCase()
  if (mode === "off" || !request.originalUrl.startsWith("/api")) return next()

  const badKey = findNonStringQuery(request.query)
  if (badKey) {
    if (reject(request, response, { field: `query.${badKey}`, rule: "non_string_query" })) return
    return next()
  }

  const hit =
    scan(request.query, "query") ||
    scan(request.body, "body") ||
    (() => {
      const rule = detectSqlInjection(request.path)
      return rule ? { field: "path", rule } : null
    })()

  if (hit && reject(request, response, hit)) return
  next()
}

// ---------- 2. Helper input aman ----------

// ID harus bilangan bulat positif; selain itu null (tolak dengan 400).
export function parseId(value) {
  const text = typeof value === "number" ? String(value) : value
  if (typeof text !== "string" || !/^[1-9]\d{0,17}$/.test(text.trim())) return null
  return Number(text.trim())
}

// page/limit selalu integer dalam batas → aman dipakai di LIMIT/OFFSET.
export function parsePagination(query, { defaultLimit = 10, maxLimit = 50 } = {}) {
  const page = Math.min(1_000_000, Math.max(1, Number.parseInt(query?.page, 10) || 1))
  const limit = Math.min(maxLimit, Math.max(1, Number.parseInt(query?.limit, 10) || defaultLimit))
  return { page, limit, offset: (page - 1) * limit }
}

// Teks pencarian: harus string, tanpa karakter kontrol, dibatasi panjangnya.
export function cleanSearch(value, max = 100) {
  if (typeof value !== "string") return ""
  return value.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, max)
}

// Pola LIKE: karakter khusus % _ \ di-escape supaya dicari apa adanya.
export function likePattern(value) {
  return `%${String(value).replace(/[\\%_]/g, "\\$&")}%`
}

// Pilih nilai hanya dari daftar putih (mis. untuk nama kolom ORDER BY).
export function pickAllowed(value, allowed, fallback) {
  return allowed.includes(value) ? value : fallback
}

// Nama tabel/kolom tidak bisa diberi "?" → wajib lolos daftar putih.
export function assertSafeIdentifier(name, allowed) {
  if (!allowed.has(name) || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) {
    throw new Error(`Identifier SQL tidak diizinkan: ${name}`)
  }
  return name
}
