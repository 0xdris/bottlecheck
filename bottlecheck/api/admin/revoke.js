import { pool } from "../../lib/db.js";
import { requireStaff } from "../../lib/http.js";
import { normalizeCode } from "../../lib/verify.js";

// Withdraws a code. Later checks report it as withdrawn. The action is written to the audit log.
export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Use POST" });
  const s = requireStaff(req, res, ["platform_admin"]);
  if (!s) return;
  const code = normalizeCode(req.body?.code);
  if (!code) return res.status(400).json({ error: "That is not a valid code." });
  try {
    const { rowCount } = await pool.query(
      `UPDATE bottles SET status = 'revoked' WHERE code = $1`,
      [code]
    );
    if (rowCount === 0) return res.status(404).json({ error: "No bottle has that code." });
    await pool.query(
      `INSERT INTO audit_log (staff_user_id, action, detail) VALUES ($1, 'revoke_code', $2)`,
      [s.uid, JSON.stringify({ code })]
    );
    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error("revoke failed:", err);
    return res.status(500).json({ error: "The code could not be withdrawn. Try again." });
  }
}
