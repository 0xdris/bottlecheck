import { test } from "node:test";
import assert from "node:assert/strict";
import { ALPHABET, makeCodes } from "../lib/codes.js";
import { normalizeCode } from "../lib/verify.js";

test("generated codes are unique, 12 characters, and accepted by the checker", () => {
  const codes = makeCodes(500);
  assert.equal(new Set(codes).size, 500);
  for (const c of codes) {
    assert.equal(c.length, 12);
    assert.equal(normalizeCode(c), c);
  }
});

test("the alphabet has no look-alike characters", () => {
  for (const ch of "01OIL") assert.ok(!ALPHABET.includes(ch), `${ch} should not be used`);
});
