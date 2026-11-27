import { createHmac, randomInt, timingSafeEqual } from "node:crypto";

export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const OTP_VALIDITY = 10 * MINUTE;
export const OTP_LOCKOUT = 15 * MINUTE;
export const MAX_WRONG_ATTEMPTS = 5;
export const EMAIL_VERIFICATION_PURPOSE = "email-verification";

export function hashSecret(purpose, key, value) {
  return createHmac("sha256", process.env.JWT_SECRET).update(`${purpose}:${key}:${value}`).digest("hex");
}

export function createOtp(purpose, key, previousHash) {
  let code, hash;
  do {
    code = String(randomInt(1_000_000)).padStart(6, "0");
    hash = hashSecret(purpose, key, code);
  } while (hash === previousHash);
  return { code, hash };
}

export function matchesOtp(purpose, key, code, hash) {
  if (!hash) return false;
  const expected = Buffer.from(hash, "hex");
  const actual = Buffer.from(hashSecret(purpose, key, code), "hex");
  return timingSafeEqual(expected, actual);
}
