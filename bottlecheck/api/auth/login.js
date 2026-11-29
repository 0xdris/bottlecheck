import bcrypt from "bcryptjs";
import { pool } from "../../lib/db.js";
import { createToken, sessionCookie } from "../../lib/session.js";
import { clientIp, rateLimited } from "../../lib/ratelimit.js";

// Compared against when the email is unknown, so a wrong email takes as long to reject as a wrong password.
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", 12);

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Use POST" });
  const email = String(req.body?.email ?? "").trim().toLowerCase();
  const password = String(req.body?.password ?? "");
  if (!email || !password) return res.status(400).json({ error: "Enter your email and password." });

  // Five attempts a minute per address and email pair slows down password guessing.
  if (await rateLimited(`login:${clientIp(req)}:${email}`, 5)) {
    return res.status(429).json({ error: "Too many attempts. Wait a minute and try again." });
  }

  try {
    const { rows } = await pool.query(
      `SELECT id, email, password_hash, role, brewery_id FROM staff_users WHERE email = $1`,
      [email]
    );
    const user = rows[0];
    const ok = await bcrypt.compare(password, user?.password_hash ?? DUMMY_HASH);
    if (!user || !ok) return res.status(401).json({ error: "Email or password is not right." });

    const token = createToken({
      uid: user.id,
      email: user.email,
      role: user.role,
      breweryId: user.brewery_id,
    });
    res.setHeader("Set-Cookie", sessionCookie(token));
    return res.status(200).json({ email: user.email, role: user.role });
  } catch (err) {
    console.error("login failed:", err);
    return res.status(500).json({ error: "Sign-in is unavailable. Try again shortly." });
  }
}
