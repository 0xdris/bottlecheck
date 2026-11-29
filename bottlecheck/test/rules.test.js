// Tests the pure rules. The one-time guard in the database needs a live Postgres and is checked after deploy.
import { test } from "node:test";
import assert from "node:assert/strict";
import { decideResult, normalizeCode } from "../lib/verify.js";

test("normalizeCode accepts a bare code and a link, in any case", () => {
  assert.equal(normalizeCode("2r2qvp2ej7b2"), "2R2QVP2EJ7B2");
  assert.equal(normalizeCode("https://bottle-auth-app.vercel.app/v/2R2QVP2EJ7B2"), "2R2QVP2EJ7B2");
});

test("normalizeCode rejects anything that cannot be a code", () => {
  assert.equal(normalizeCode(""), null);
  assert.equal(normalizeCode("ABC"), null);
  assert.equal(normalizeCode("0OO1II1LLLL1"), null); // look-alike characters are not in the alphabet
  assert.equal(normalizeCode(12345), null);
});

test("decideResult follows the verification order", () => {
  assert.equal(decideResult(undefined), "unknown");
  assert.equal(decideResult({ status: "revoked", batch_id: 1, first_verified_at: null }), "withdrawn");
  assert.equal(decideResult({ status: "locked", batch_id: 1, first_verified_at: null }), "locked");
  assert.equal(decideResult({ status: "issued", batch_id: null, first_verified_at: null }), "not_registered");
  assert.equal(decideResult({ status: "issued", batch_id: 1, first_verified_at: new Date() }), "already_verified");
  assert.equal(decideResult({ status: "issued", batch_id: 1, first_verified_at: null }), "authentic");
});
