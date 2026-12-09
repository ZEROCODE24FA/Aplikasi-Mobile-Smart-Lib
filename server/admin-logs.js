// =====================================================
// SmartLib UNS — Endpoint admin untuk melihat log
//
//   GET /api/admin/logs         ?page &pageSize &level &type &q
//   GET /api/admin/logs/stats   ringkasan 24 jam terakhir
// =====================================================

import express from "express"
import { EVENT_TYPES } from "./activity-log.js"

const LEVELS = ["info", "warn", "error"]

function parseDetails(value) {
  if (value == null) return null
  if (typeof value === "string") {
    try {
      return JSON.parse(value)
    } catch {
      return value
    }
  }
  return value
}

export function createLogRoutes({ pool, requireAdmin }) {
  const router = express.Router()

  router.get("/logs", requireAdmin, async (request, response, next) => {
    try {
      const level = typeof request.query.level === "string" ? request.query.level : ""
      const type = typeof request.query.type === "string" ? request.query.type : ""
      const q = typeof request.query.q === "string" ? request.query.q.trim().slice(0, 100) : ""
      const page = Math.max(Number.parseInt(request.query.page, 10) || 1, 1)
      const pageSize = Math.min(
        Math.max(Number.parseInt(request.query.pageSize, 10) || 25, 1),
        100,
      )

      const where = []
      const params = []

      if (LEVELS.includes(level)) {
        where.push("level = ?")
        params.push(level)
      }
      if (EVENT_TYPES.includes(type)) {
        where.push("event_type = ?")
        params.push(type)
      }
      if (q) {
        const like = `%${q.replace(/[\\%_]/g, "\\$&")}%`
        where.push(
          "(message LIKE ? OR actor_email LIKE ? OR ip_address LIKE ? OR path LIKE ?)",
        )
        params.push(like, like, like, like)
      }

      const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : ""

      const [[{ total }]] = await pool.query(
        `SELECT COUNT(*) AS total FROM activity_logs ${whereSql}`,
        params,
      )

      const [rows] = await pool.query(
        `SELECT id,
                DATE_FORMAT(created_at, '%Y-%m-%dT%H:%i:%sZ') AS created_at,
                level, event_type, message, actor_type, actor_id, actor_email,
                ip_address, method, path, status_code, user_agent, details
           FROM activity_logs
           ${whereSql}
          ORDER BY id DESC
          LIMIT ? OFFSET ?`,
        [...params, pageSize, (page - 1) * pageSize],
      )

      response.json({
        total: Number(total),
        page,
        pageSize,
        logs: rows.map((row) => ({
          id: row.id,
          createdAt: row.created_at,
          level: row.level,
          type: row.event_type,
          message: row.message,
          actorType: row.actor_type,
          actorId: row.actor_id,
          actorEmail: row.actor_email,
          ip: row.ip_address,
          method: row.method,
          path: row.path,
          status: row.status_code,
          userAgent: row.user_agent,
          details: parseDetails(row.details),
        })),
      })
    } catch (error) {
      next(error)
    }
  })

  router.get("/logs/stats", requireAdmin, async (_request, response, next) => {
    try {
      const since = "created_at >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL 24 HOUR)"

      const [[byType], [byLevel], [failedIps]] = await Promise.all([
        pool.query(
          `SELECT event_type AS name, COUNT(*) AS total
             FROM activity_logs WHERE ${since} GROUP BY event_type`,
        ),
        pool.query(
          `SELECT level AS name, COUNT(*) AS total
             FROM activity_logs WHERE ${since} GROUP BY level`,
        ),
        pool.query(
          `SELECT ip_address AS ip, COUNT(*) AS total
             FROM activity_logs
            WHERE ${since} AND event_type = 'AUTH_FAILURE' AND ip_address IS NOT NULL
            GROUP BY ip_address
            ORDER BY total DESC
            LIMIT 5`,
        ),
      ])

      const toMap = (rows) =>
        Object.fromEntries(rows.map((r) => [r.name, Number(r.total)]))
      const typeMap = toMap(byType)

      response.json({
        stats: {
          last24h: Object.values(typeMap).reduce((a, b) => a + b, 0),
          byType: typeMap,
          byLevel: toMap(byLevel),
          topFailedIps: failedIps.map((r) => ({ ip: r.ip, total: Number(r.total) })),
        },
      })
    } catch (error) {
      next(error)
    }
  })

  return router
}