import { pool } from "./db.js";

export function clientIp(req) {
  // Vercel puts the real client address first in x-forwarded-for.
  const forwarded = (req.headers["x-forwarded-for"] ?? "").split(",")[0].trim();
  return forwarded || req.socket?.remoteAddress || "unknown";
}

// Fixed one-minute window. Returns true when the caller has gone over the limit.
export async function rateLimited(key, limitPerMinute) {
  const { rows } = await pool.query(
    `INSERT INTO rate_limits (key, window_start, hits)
     VALUES ($1, date_trunc('minute', now()), 1)
     ON CONFLICT (key, window_start) DO UPDATE SET hits = rate_limits.hits + 1
     RETURNING hits`,
    [key]
  );
  return rows[0].hits > limitPerMinute;
}
