import { pool } from "./db.js";

// Copy shown to consumers. Keep it plain: the check confirms the bottle, not what is inside it.
export const MESSAGES = {
  authentic: {
    title: "Authentic bottle",
    message: "This bottle is authentic. Its code matches a genuine bottle from the brewery's records. The check confirms the bottle is genuine, not what is inside it.",
  },
  already_verified: {
    title: "Previously verified",
    message: "This code has already been checked. Do not rely on this result alone. Contact support if you believe this is your first scan.",
  },
  withdrawn: {
    title: "Not authentic",
    message: "The brewery has withdrawn this code, so this bottle cannot be verified as genuine. Do not drink it. Report it using the reference below.",
  },
  locked: {
    title: "Expired or locked",
    message: "This code is no longer available for verification. Do not treat it as verified.",
  },
  not_registered: {
    title: "Not yet registered",
    message: "This code has been issued but not yet linked to a bottle. Do not treat this bottle as verified. Contact the seller.",
  },
  unknown: {
    title: "Not authentic",
    message: "We could not find this code, so this bottle cannot be verified as genuine. Do not drink it. Report it using the reference below.",
  },
};

// Accepts a bare code or a link such as https://.../v/CODE. Anything that cannot be a code returns null,
// so malformed input never reaches the database.
export function normalizeCode(raw) {
  if (typeof raw !== "string") return null;
  const code = raw.trim().split("/").pop().split("#").pop().toUpperCase();
  // Same alphabet as lib/codes.js: 12 characters, no 0, O, 1, I or L.
  return /^[A-HJ-KM-NP-Z2-9]{12}$/.test(code) ? code : null;
}

// The verification rules in one pure function, so they can be tested without a database.
// Order matters: a withdrawn code stays withdrawn even if it was checked before.
export function decideResult(row) {
  if (!row) return "unknown";
  if (row.status === "revoked") return "withdrawn";
  if (row.status === "locked") return "locked";
  if (row.batch_id == null) return "not_registered";
  if (row.first_verified_at) return "already_verified";
  return "authentic";
}

async function bottleDetails(code) {
  const { rows } = await pool.query(
    `SELECT br.name AS brewery, b.name AS brand, ba.batch_no, c.carton_no,
            ba.manufactured_on, ba.expiry_on
       FROM bottles bo
       JOIN batches ba    ON ba.id = bo.batch_id
       JOIN brands b      ON b.id = ba.brand_id
       JOIN breweries br  ON br.id = bo.brewery_id
       LEFT JOIN cartons c ON c.id = bo.carton_id
      WHERE bo.code = $1`,
    [code]
  );
  const d = rows[0];
  if (!d) return null;
  return {
    brewery: d.brewery,
    product: d.brand,
    batchNo: d.batch_no,
    cartonNo: d.carton_no,
    manufacturedOn: d.manufactured_on,
    expiryOn: d.expiry_on,
  };
}

export async function verifyCode(rawCode, userAgent) {
  const code = normalizeCode(rawCode);
  if (!code) return { result: "unknown", ...MESSAGES.unknown, details: null };

  // The one-time guard. This single UPDATE checks the rules and marks the first verification together.
  // If two phones scan the same bottle at the same moment, only one UPDATE can match the row.
  const claimed = await pool.query(
    `UPDATE bottles
        SET first_verified_at = now()
      WHERE code = $1
        AND status = 'issued'
        AND batch_id IS NOT NULL
        AND first_verified_at IS NULL
      RETURNING id`,
    [code]
  );

  let result;
  let bottleId = null;
  if (claimed.rowCount === 1) {
    result = "authentic";
    bottleId = claimed.rows[0].id;
  } else {
    // Nothing was claimed, so read the bottle and work out why.
    const { rows } = await pool.query(
      `SELECT id, status, batch_id, first_verified_at FROM bottles WHERE code = $1`,
      [code]
    );
    result = decideResult(rows[0]);
    bottleId = rows[0]?.id ?? null;
  }

  // Every attempt is logged, including failed ones, so the brewery and admin records are complete.
  await pool.query(
    `INSERT INTO scans (code, bottle_id, result, user_agent) VALUES ($1, $2, $3, $4)`,
    [code, bottleId, result, userAgent ? userAgent.slice(0, 200) : null]
  );

  const showsBottle = result === "authentic" || result === "already_verified";
  const details = showsBottle ? await bottleDetails(code) : null;
  return { result, ...MESSAGES[result], details };
}
