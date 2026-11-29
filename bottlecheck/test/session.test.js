import { test } from "node:test";
import assert from "node:assert/strict";
process.env.SESSION_SECRET = "test-secret-that-is-at-least-32-characters-long";
const { createToken, readToken } = await import("../lib/session.js");

test("a signed session reads back with its role and brewery", () => {
  const token = createToken({ uid: 7, email: "a@b.co", role: "brewery_staff", breweryId: 1 });
  const payload = readToken(token);
  assert.equal(payload.role, "brewery_staff");
  assert.equal(payload.breweryId, 1);
});

test("a tampered session is rejected", () => {
  const token = createToken({ uid: 7, role: "brewery_staff", breweryId: 1 });
  const [body, sig] = token.split(".");
  const forged = Buffer.from(JSON.stringify({ uid: 7, role: "platform_admin", exp: 9999999999 })).toString("base64url");
  assert.equal(readToken(`${forged}.${sig}`), null);
  assert.equal(readToken(`${body}x.${sig}`), null);
  assert.equal(readToken("not-a-token"), null);
});
