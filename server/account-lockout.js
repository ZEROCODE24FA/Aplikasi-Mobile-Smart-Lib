// server/account-lockout.js
// Kebijakan penguncian akun: 4x salah password -> kunci 2 menit (berulang).

export const MAX_FAILED_LOGIN_ATTEMPTS = 4
export const LOCKOUT_DURATION_MINUTES = 2

const ALLOWED_TABLES = new Set(["users", "admins"])

function assertValidTable(table) {
    if (!ALLOWED_TABLES.has(table)) {
        throw new Error(`Tabel lockout tidak valid: ${table}`)
    }
}

export function formatRemainingDuration(totalSeconds) {
    const seconds = Math.max(Number(totalSeconds) || 0, 0)
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60

    if (mins > 0 && secs > 0) return `${mins} menit ${secs} detik`
    if (mins > 0) return `${mins} menit`
    return `${secs} detik`
}

// Cek apakah akun masih dalam masa penguncian di database.
export async function getActiveLockStatus(pool, table, accountId) {
    assertValidTable(table)
    const [rows] = await pool.execute(
        `SELECT
       failed_login_attempts,
       GREATEST(TIMESTAMPDIFF(SECOND, UTC_TIMESTAMP(), locked_until), 0) AS remaining_seconds,
       locked_until > UTC_TIMESTAMP() AS is_locked
     FROM ${table}
     WHERE id = ?
     LIMIT 1`,
        [accountId],
    )

    const row = rows[0]
    if (!row || !row.is_locked) {
        return { isLocked: false, retryAfterSeconds: 0 }
    }

    return {
        isLocked: true,
        retryAfterSeconds: Math.max(Number(row.remaining_seconds) || 1, 1),
    }
}

// Catat kegagalan password dengan transaksi + row lock (FOR UPDATE).
export async function recordFailedLoginAttempt(pool, table, accountId) {
    assertValidTable(table)
    const connection = await pool.getConnection()

    try {
        await connection.beginTransaction()

        const [rows] = await connection.execute(
            `SELECT
         failed_login_attempts,
         locked_until IS NOT NULL AND locked_until <= UTC_TIMESTAMP() AS lock_expired,
         locked_until IS NOT NULL AND locked_until > UTC_TIMESTAMP() AS still_locked,
         GREATEST(TIMESTAMPDIFF(SECOND, UTC_TIMESTAMP(), locked_until), 0) AS remaining_seconds
       FROM ${table}
       WHERE id = ?
       LIMIT 1
       FOR UPDATE`,
            [accountId],
        )

        const current = rows[0]
        if (!current) {
            await connection.commit()
            return { locked: false, attempts: 0, remainingAttempts: MAX_FAILED_LOGIN_ATTEMPTS, retryAfterSeconds: 0 }
        }

        if (current.still_locked) {
            await connection.commit()
            return {
                locked: true,
                attempts: Number(current.failed_login_attempts),
                remainingAttempts: 0,
                retryAfterSeconds: Math.max(Number(current.remaining_seconds) || 1, 1),
            }
        }

        // Jika masa kunci sebelumnya sudah berakhir, mulai hitung dari 1 lagi.
        const previousAttempts = current.lock_expired
            ? 0
            : Number(current.failed_login_attempts || 0)
        const nextAttempts = previousAttempts + 1
        const shouldLock = nextAttempts >= MAX_FAILED_LOGIN_ATTEMPTS

        if (shouldLock) {
            await connection.execute(
                `UPDATE ${table}
            SET failed_login_attempts = ?,
                locked_until = DATE_ADD(UTC_TIMESTAMP(), INTERVAL ? MINUTE)
          WHERE id = ?`,
                [nextAttempts, LOCKOUT_DURATION_MINUTES, accountId],
            )
        } else {
            await connection.execute(
                `UPDATE ${table}
            SET failed_login_attempts = ?,
                locked_until = NULL
          WHERE id = ?`,
                [nextAttempts, accountId],
            )
        }

        await connection.commit()

        return {
            locked: shouldLock,
            attempts: nextAttempts,
            remainingAttempts: Math.max(MAX_FAILED_LOGIN_ATTEMPTS - nextAttempts, 0),
            retryAfterSeconds: shouldLock ? LOCKOUT_DURATION_MINUTES * 60 : 0,
        }
    } catch (error) {
        await connection.rollback().catch(() => { })
        throw error
    } finally {
        connection.release()
    }
}

// Reset counter ketika login berhasil.
export async function resetLoginLockout(pool, table, accountId) {
    assertValidTable(table)
    await pool.execute(
        `UPDATE ${table}
        SET failed_login_attempts = 0,
            locked_until = NULL
      WHERE id = ?`,
        [accountId],
    )
}