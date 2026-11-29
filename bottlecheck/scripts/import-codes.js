// Loads a codes.csv from the code generator into the database.
//   node scripts/import-codes.js ./codes-batch-001/codes.csv
// Safe to run twice: codes that already exist are skipped.
import { readFileSync } from "node:fs";
import { pool } from "../lib/db.js";

const file = process.argv[2];
if (!file) {
  console.error("Pass the path to codes.csv.");
  process.exit(1);
}

// Reads one CSV line. Handles the quoted brewery name the generator writes.
function parseLine(line) {
  const fields = [];
  let cur = "";
  let quoted = false;
  for (const ch of line) {
    if (ch === '"') quoted = !quoted;
    else if (ch === "," && !quoted) { fields.push(cur); cur = ""; }
    else cur += ch;
  }
  fields.push(cur);
  return fields;
}

const lines = readFileSync(file, "utf8").trim().split(/\r?\n/);
const header = parseLine(lines[0]);
const idx = Object.fromEntries(header.map((h, i) => [h, i]));
const rows = lines.slice(1).map(parseLine);

const client = await pool.connect();
try {
  await client.query("BEGIN");
  const groups = new Map();
  for (const r of rows) {
    const key = `${r[idx.brewery]}|${r[idx.batch]}`;
    if (!groups.has(key)) groups.set(key, { brewery: r[idx.brewery], batch: r[idx.batch], codes: [] });
    groups.get(key).codes.push(r[idx.code]);
  }

  for (const g of groups.values()) {
    const br = await client.query(`SELECT id FROM breweries WHERE name = $1`, [g.brewery]);
    if (!br.rows[0]) throw new Error(`Brewery "${g.brewery}" is not in the database. Add it first.`);
    const breweryId = br.rows[0].id;

    const cb = await client.query(
      `INSERT INTO code_batches (brewery_id, batch_ref, issued_count)
       VALUES ($1, $2, $3)
       ON CONFLICT (brewery_id, batch_ref) DO UPDATE SET batch_ref = EXCLUDED.batch_ref
       RETURNING id`,
      [breweryId, g.batch, g.codes.length]
    );
    const inserted = await client.query(
      `INSERT INTO bottles (code, brewery_id, code_batch_id)
       SELECT u, $2, $3 FROM unnest($1::text[]) AS u
       ON CONFLICT (code) DO NOTHING
       RETURNING code`,
      [g.codes, breweryId, cb.rows[0].id]
    );
    console.log(`${g.batch}: ${inserted.rowCount} new codes, ${g.codes.length - inserted.rowCount} already present`);
  }
  await client.query("COMMIT");
} catch (err) {
  await client.query("ROLLBACK");
  console.error(err.message);
  process.exitCode = 1;
} finally {
  client.release();
  await pool.end();
}
