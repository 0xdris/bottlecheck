// Creates a staff account.
//   node scripts/create-staff.js --email admin@bottlecheck.ng --password "a long passphrase" --role platform_admin
//   node scripts/create-staff.js --email staff@samplebrewery.com --password "..." --role brewery_staff --brewery "Sample Brewery Ltd"
import bcrypt from "bcryptjs";
import { pool } from "../lib/db.js";

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i += 2) out[argv[i].replace(/^--/, "")] = argv[i + 1];
  return out;
}

const a = parseArgs(process.argv.slice(2));
const email = String(a.email ?? "").trim().toLowerCase();
const password = String(a.password ?? "");
const role = a.role;

try {
  if (!email.includes("@")) throw new Error("Pass a valid --email.");
  if (password.length < 12) throw new Error("Passwords need at least 12 characters.");
  if (!["brewery_staff", "platform_admin"].includes(role)) throw new Error("--role must be brewery_staff or platform_admin.");

  let breweryId = null;
  if (role === "brewery_staff") {
    if (!a.brewery) throw new Error("Brewery staff need --brewery \"<name>\".");
    const { rows } = await pool.query(`SELECT id FROM breweries WHERE name = $1`, [a.brewery]);
    if (!rows[0]) throw new Error(`No brewery named "${a.brewery}". Check the name in the breweries table.`);
    breweryId = rows[0].id;
  }

  const hash = await bcrypt.hash(password, 12);
  await pool.query(
    `INSERT INTO staff_users (email, password_hash, role, brewery_id) VALUES ($1, $2, $3, $4)`,
    [email, hash, role, breweryId]
  );
  console.log(`Created ${role} account for ${email}.`);
} catch (err) {
  console.error(err.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
