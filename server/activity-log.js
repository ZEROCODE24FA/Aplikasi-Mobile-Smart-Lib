// =====================================================
// SmartLib UNS — Logging and Monitoring
//
// - logEvent()        : tulis satu catatan ke tabel activity_logs
// - activityMonitor   : middleware (deteksi request mencurigakan,
//                       akses ditolak, rate limit, aksi admin, error 5xx)
// - logServerError()  : dipakai error handler di index.js
//
// Data sensitif (password, token, OTP, captcha) disensor otomatis.
// =====================================================

const LEVELS = ["info", "warn", "error"]

export const EVENT_TYPES = [
  "AUTH_SUCCESS",
  "AUTH_FAILURE",
  "ACCESS_DENIED",
  "RATE_LIMITED",
  "SUSPICIOUS_REQUEST",
  "ADMIN_ACTION",
  "SERVER_ERROR",
]

// Event yang dicatat langsung oleh handler: middleware tidak perlu mencatat ulang.
const HANDLER_LOGGED_TYPES = new Set(["AUTH_SUCCESS", "AUTH_FAILURE", "SERVER_ERROR"])

const SENSITIVE_KEYS = [
  "password",
  "pass",
  "token",
  "otp",
  "code",
  "captcha",
  "authorization",
  "cookie",
  "secret",
]
const MAX_STRING = 1000
const RETENTION_DAYS = 90

const SUSPICIOUS_PATTERNS = [
  {
    name: "sql_injection",
    re: /(\bunion\b[\s\S]{0,30}\bselect\b|\b(?:or|and)\b\s+['"]?\d+['"]?\s*=\s*['"]?\d+|['"]\s*(?:or|and)\s+['"]|['"]\s*(?:--|#)|;\s*(?:drop|delete|truncate|insert|update)\s|\bsleep\s*\(|\binformation_schema\b)/i,
  },
  {
    name: "xss",
    re: /(<script|javascript:|\bon(?:error|load|click)\s*=)/i,
  },
  {
    name: "path_traversal",
    re: /(\.\.[\/\\]|%2e%2e)/i,
  },
]

let pool = null

export function initActivityLog(dbPool) {
  pool = dbPool

  // Hapus log lama supaya tabel tidak membengkak.
  pool
    .execute(
      `DELETE FROM activity_logs
        WHERE created_at < DATE_SUB(UTC_TIMESTAMP(), INTERVAL ${RETENTION_DAYS} DAY)`,
    )
    .catch((error) => {
      console.error(
        "activity_logs belum siap (sudah menjalankan 008_activity_logs.sql?):",
        error.message,
      )
    })
}

export function sanitize(value, depth = 0) {
  if (value == null) return null
  if (depth > 4) return "[dipotong]"
  if (typeof value === "string") {
    return value.length > MAX_STRING ? `${value.slice(0, MAX_STRING)}…` : value
  }
  if (Array.isArray(value)) {
    return value.slice(0, 20).map((item) => sanitize(item, depth + 1))
  }
  if (typeof value === "object") {
    const out = {}
    for (const [key, item] of Object.entries(value)) {
      out[key] = SENSITIVE_KEYS.some((s) => key.toLowerCase().includes(s))
        ? "[DISENSOR]"
        : sanitize(item, depth + 1)
    }
    return out
  }
  return value
}

export function getClientIp(request) {
  const raw = request?.ip || request?.socket?.remoteAddress || ""
  return raw.replace(/^::ffff:/, "").slice(0, 45) || null
}

function actorFromRequest(request) {
  if (request?.admin) {
    return { type: "admin", id: request.admin.id, email: request.admin.email }
  }
  if (request?.user) {
    return { type: "user", id: request.user.id, email: request.user.email }
  }
  return { type: "guest" }
}

// Tidak pernah melempar error: kegagalan logging tidak boleh merusak request.
export async function logEvent({
  level = "info",
  type,
  message,
  request,
  actor,
  details,
  status,
} = {}) {
  if (request && HANDLER_LOGGED_TYPES.has(type)) request.activityLogged = true

  if (!pool) {
    console.warn("activity-log belum diinisialisasi: panggil initActivityLog(pool).")
    return
  }

  const who = actor ?? actorFromRequest(request)

  try {
    await pool.execute(
      `INSERT INTO activity_logs
         (created_at, level, event_type, message, actor_type, actor_id,
          actor_email, ip_address, method, path, status_code, user_agent, details)
       VALUES (UTC_TIMESTAMP(), ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        LEVELS.includes(level) ? level : "info",
        String(type).slice(0, 40),
        String(message ?? "").slice(0, 255),
        who.type ?? "guest",
        who.id ?? null,
        who.email ? String(who.email).slice(0, 190) : null,
        getClientIp(request),
        request?.method ?? null,
        request?.originalUrl ? request.originalUrl.split("?")[0].slice(0, 255) : null,
        status ?? null,
        request?.get?.("user-agent")?.slice(0, 255) ?? null,
        details ? JSON.stringify(sanitize(details)) : null,
      ],
    )
  } catch (error) {
    console.error("Gagal menulis activity_logs:", error.message, { type, message })
  }
}

export function logServerError(error, request) {
  return logEvent({
    level: "error",
    type: "SERVER_ERROR",
    message: error?.message || "Unhandled error",
    request,
    status: 500,
    details: {
      name: error?.name,
      sqlCode: error?.code,
      stack: error?.stack?.split("\n").slice(0, 6).join("\n"),
    },
  })
}

function safeDecode(text) {
  try {
    return decodeURIComponent(text.replace(/\+/g, " "))
  } catch {
    return text
  }
}

function collectStrings(value, out = [], depth = 0) {
  if (typeof value === "string") out.push(value)
  else if (depth < 4 && value && typeof value === "object") {
    for (const item of Object.values(value)) collectStrings(item, out, depth + 1)
  }
  return out
}

function findThreat(targets) {
  for (const target of targets) {
    const hit = SUSPICIOUS_PATTERNS.find((p) => p.re.test(target))
    if (hit) return { name: hit.name, sample: target.slice(0, 200) }
  }
  return null
}

// Pasang SETELAH express.json() dan SEBELUM semua route.
export async function activityMonitor(request, response, next) {
  if (!request.originalUrl.startsWith("/api")) return next()

  // Setelah respons selesai, catat hasil yang belum dicatat oleh handler.
  response.on("finish", () => {
    if (request.activityLogged) return

    const status = response.statusCode
    const path = request.originalUrl.split("?")[0]

    if (status === 429) {
      logEvent({ level: "warn", type: "RATE_LIMITED", message: "Batas request terlampaui", request, status })
    } else if (status === 401 || status === 403) {
      logEvent({ level: "warn", type: "ACCESS_DENIED", message: `Akses ditolak (${status})`, request, status })
    } else if (status >= 500) {
      logEvent({ level: "error", type: "SERVER_ERROR", message: `Server membalas ${status}`, request, status })
    } else if (
      request.admin &&
      !["GET", "HEAD", "OPTIONS"].includes(request.method) &&
      status < 400
    ) {
      logEvent({
        type: "ADMIN_ACTION",
        message: `${request.method} ${path}`,
        request,
        status,
        details: { body: request.body },
      })
    }
  })

  try {
    const targets = [
      safeDecode(request.originalUrl),
      ...collectStrings(sanitize(request.body)),
    ]
    const threat = findThreat(targets)

    if (threat) {
      await logEvent({
        level: "warn",
        type: "SUSPICIOUS_REQUEST",
        message: `Pola mencurigakan terdeteksi: ${threat.name}`,
        request,
        details: { pattern: threat.name, sample: threat.sample },
      })
    }
  } catch (error) {
    console.error("activityMonitor gagal memindai request:", error.message)
  }

  next()
}