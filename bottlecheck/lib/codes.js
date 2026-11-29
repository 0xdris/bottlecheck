import { randomInt } from "node:crypto";

// No 0/O or 1/I/L, so codes read clearly on a printed label. verify.js uses the same alphabet.
export const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
// 12 characters is about 60 bits: too many to guess or walk through.
export const CODE_LENGTH = 12;

export function makeCode() {
  // randomInt is cryptographically secure. Math.random is predictable, so it is never used for codes.
  let out = "";
  for (let i = 0; i < CODE_LENGTH; i++) out += ALPHABET[randomInt(ALPHABET.length)];
  return out;
}

export function makeCodes(count) {
  const set = new Set();
  while (set.size < count) set.add(makeCode());
  return [...set];
}
