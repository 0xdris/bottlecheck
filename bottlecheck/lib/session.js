import { createHmac, timingSafeEqual } from "node:crypto";

// Sessions are signed cookies, so the server needs no session table. The secret must stay private.
const MAX_AGE_SECONDS = 8 * 60 * 60; // a working shift

function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("SESSION_SECRET must be set to at least 32 characters.");
  return s;
}

function sign(body) {
  return createHmac("sha256", secret()).update(body).digest("base64url");
}

export function createToken(payload) {
  const body = Buffer.from(
    JSON.stringify({ ...payload, exp: Math.floor(Date.now() / 1000) + MAX_AGE_SECONDS })
  ).toString("base64url");
  return `${body}.${sign(body)}`;
}

export function readToken(token) {
  if (typeof token !== "string" || !token.includes(".")) return null;
  const [body, sig] = token.split(".");
  // Compare in constant time, so a wrong signature can't be found one character at a time.
  const expected = Buffer.from(sign(body));
  const given = Buffer.from(sig ?? "");
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
  if (!payload.exp || payload.exp < Date.now() / 1000) return null;
  return payload;
}

export function currentSession(req) {
  const m = /(?:^|;\s*)bc_session=([^;]+)/.exec(req.headers.cookie ?? "");
  return m ? readToken(m[1]) : null;
}

// HttpOnly keeps the token away from page scripts. Secure is set on Vercel, where the site is HTTPS.
export function sessionCookie(token) {
  return `bc_session=${token}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${MAX_AGE_SECONDS}`;
}

export function clearSessionCookie() {
  return "bc_session=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0";
}
