import { randomBytes } from "node:crypto";

// Crockford base32: no I, L, O, U — avoids look-alike characters when someone copies the code by hand.
const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

/** 16 random chars x 5 bits = 80 bits of entropy. `b & 31` is unbiased because 256 is divisible by 32. */
export function generateTrackingId(): string {
  const chars = Array.from(randomBytes(16), (b) => ALPHABET[b & 31]).join("");
  return `SR-${chars.slice(0, 4)}-${chars.slice(4, 8)}-${chars.slice(8, 12)}-${chars.slice(12, 16)}`;
}

/** Accepts sloppy input (lowercase, spaces, missing prefix/hyphens, O/I/L typos). Returns null if it can't be a valid code. */
export function normalizeTrackingId(input: unknown): string | null {
  if (typeof input !== "string" || input.length > 64) return null;
  let s = input.toUpperCase().replace(/[\s-]/g, "").replace(/O/g, "0").replace(/[IL]/g, "1");
  if (s.length === 18 && s.startsWith("SR")) s = s.slice(2);
  if (s.length !== 16) return null;
  for (const ch of s) if (!ALPHABET.includes(ch)) return null;
  return `SR-${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8, 12)}-${s.slice(12, 16)}`;
}
