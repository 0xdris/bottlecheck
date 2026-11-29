import { pool } from "../../lib/db.js";
import { requireStaff } from "../../lib/http.js";

// Everything the brewery dashboard shows. Every query is filtered to the signed-in brewery.
export default async function handler(req, res) {
  if (req.method !== "GET") return res.status(405).json({ error: "Use GET" });
  const s = requireStaff(req, res, ["brewery_staff"]);
  if (!s) return;
  const b = s.breweryId;
  try {
    const [stats, bottles, scans] = await Promise.all([
      pool.query(
        `SELECT COUNT(*)::int AS issued,
                COUNT(*) FILTER (WHERE batch_id IS NOT NULL)::int AS registered,
                COUNT(*) FILTER (WHERE first_verified_at IS NOT NULL)::int AS verified,
                COUNT(*) FILTER (WHERE status = 'locked')::int AS locked,
                COUNT(*) FILTER (WHERE status = 'revoked')::int AS withdrawn
           FROM bottles WHERE brewery_id = $1`,
        [b]
      ),
      pool.query(
        `SELECT bo.code, bo.status, bo.first_verified_at, br.name AS brand, ba.batch_no, c.carton_no
           FROM bottles bo
           LEFT JOIN batches ba ON ba.id = bo.batch_id
           LEFT JOIN brands br  ON br.id = ba.brand_id
           LEFT JOIN cartons c  ON c.id = bo.carton_id
          WHERE bo.brewery_id = $1
          ORDER BY bo.id DESC
          LIMIT 200`,
        [b]
      ),
      pool.query(
        `SELECT s.code, s.result, s.scanned_at
           FROM scans s JOIN bottles bo ON bo.id = s.bottle_id
          WHERE bo.brewery_id = $1
          ORDER BY s.scanned_at DESC
          LIMIT 20`,
        [b]
      ),
    ]);
    return res.status(200).json({ stats: stats.rows[0], bottles: bottles.rows, scans: scans.rows });
  } catch (err) {
    console.error("summary failed:", err);
    return res.status(500).json({ error: "Dashboard is unavailable. Try again shortly." });
  }
}
