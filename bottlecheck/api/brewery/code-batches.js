import { pool } from "../../lib/db.js";
import { requireStaff } from "../../lib/http.js";
import { makeCodes } from "../../lib/codes.js";

const BATCH_REF = /^[A-Za-z0-9-]{3,40}$/;

// GET                -> the brewery's code batches
// GET ?ref=BATCH-001 -> every code in one batch, for printing
// POST               -> create a batch of new, unscanned codes
export default async function handler(req, res) {
  const s = requireStaff(req, res, ["brewery_staff"]);
  if (!s) return;
  const b = s.breweryId;

  try {
    if (req.method === "GET" && req.query?.ref) {
      const ref = String(req.query.ref).toUpperCase();
      const { rows } = await pool.query(
        `SELECT bo.code FROM bottles bo
           JOIN code_batches cb ON cb.id = bo.code_batch_id
          WHERE cb.brewery_id = $1 AND cb.batch_ref = $2
          ORDER BY bo.code`,
        [b, ref]
      );
      if (rows.length === 0) return res.status(404).json({ error: "No codes found for that batch." });
      return res.status(200).json({ batchRef: ref, codes: rows.map((r) => r.code) });
    }

    if (req.method === "GET") {
      const { rows } = await pool.query(
        `SELECT cb.batch_ref, cb.issued_count, cb.created_at,
                COUNT(bo.id) FILTER (WHERE bo.first_verified_at IS NOT NULL)::int AS verified
           FROM code_batches cb
           LEFT JOIN bottles bo ON bo.code_batch_id = cb.id
          WHERE cb.brewery_id = $1
          GROUP BY cb.id
          ORDER BY cb.created_at DESC`,
        [b]
      );
      return res.status(200).json({ batches: rows });
    }

    if (req.method !== "POST") {
      res.setHeader("Allow", "GET, POST");
      return res.status(405).json({ error: "Use GET or POST" });
    }

    const batchRef = String(req.body?.batchRef ?? "").trim().toUpperCase();
    const count = Number(req.body?.count);
    if (!BATCH_REF.test(batchRef)) {
      return res.status(400).json({ error: "Batch name: 3 to 40 letters, numbers or dashes." });
    }
    if (!Number.isInteger(count) || count < 1 || count > 1000) {
      return res.status(400).json({ error: "Count must be a whole number from 1 to 1000." });
    }

    // One transaction: the batch record and all its codes are saved together, or not at all.
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const cb = await client.query(
        `INSERT INTO code_batches (brewery_id, batch_ref, issued_count)
         VALUES ($1, $2, $3)
         ON CONFLICT (brewery_id, batch_ref) DO NOTHING
         RETURNING id`,
        [b, batchRef, count]
      );
      if (cb.rowCount === 0) {
        await client.query("ROLLBACK");
        return res.status(409).json({ error: `Batch ${batchRef} already exists. Use a new batch name.` });
      }
      const batchId = cb.rows[0].id;

      // Random codes can, very rarely, clash with existing ones. Insert, keep what was saved, and retry the rest.
      let remaining = makeCodes(count);
      const issued = [];
      for (let attempt = 0; attempt < 3 && remaining.length > 0; attempt++) {
        const ins = await client.query(
          `INSERT INTO bottles (code, brewery_id, code_batch_id)
           SELECT u, $2, $3 FROM unnest($1::text[]) AS u
           ON CONFLICT (code) DO NOTHING
           RETURNING code`,
          [remaining, b, batchId]
        );
        issued.push(...ins.rows.map((r) => r.code));
        const done = new Set(issued);
        remaining = remaining.filter((c) => !done.has(c));
      }
      if (remaining.length > 0) throw new Error("Could not generate enough unique codes.");

      await client.query(
        `INSERT INTO audit_log (staff_user_id, action, detail) VALUES ($1, 'create_codes', $2)`,
        [s.uid, JSON.stringify({ batchRef, count })]
      );
      await client.query("COMMIT");
      return res.status(201).json({ batchRef, count, codes: issued });
    } catch (err) {
      await client.query("ROLLBACK").catch(() => {});
      throw err;
    } finally {
      client.release();
    }
  } catch (err) {
    console.error("code batch failed:", err);
    return res.status(500).json({ error: "Codes could not be created. Try again." });
  }
}
