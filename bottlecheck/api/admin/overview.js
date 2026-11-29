import { pool } from "../../lib/db.js";
import { requireStaff } from "../../lib/http.js";

// Platform-wide view for platform admins: every brewery, plus scans that need attention.
export default async function handler(req, res) {
  if (req.method !== "GET") return res.status(405).json({ error: "Use GET" });
  const s = requireStaff(req, res, ["platform_admin"]);
  if (!s) return;
  try {
    const [breweries, alerts, totals] = await Promise.all([
      pool.query(
        `SELECT br.name,
                COUNT(bo.id)::int AS codes,
                COUNT(bo.id) FILTER (WHERE bo.first_verified_at IS NOT NULL)::int AS verified
           FROM breweries br
           LEFT JOIN bottles bo ON bo.brewery_id = br.id
          GROUP BY br.id ORDER BY br.name`
      ),
      pool.query(
        `SELECT code, result, scanned_at FROM scans
          WHERE result IN ('already_verified', 'withdrawn', 'locked')
          ORDER BY scanned_at DESC LIMIT 50`
      ),
      pool.query(`SELECT COUNT(*)::int AS codes FROM bottles`),
    ]);
    return res.status(200).json({
      breweries: breweries.rows,
      alerts: alerts.rows,
      totalCodes: totals.rows[0].codes,
    });
  } catch (err) {
    console.error("overview failed:", err);
    return res.status(500).json({ error: "Overview is unavailable. Try again shortly." });
  }
}
