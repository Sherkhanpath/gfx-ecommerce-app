import { randomBytes, randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import User from "../models/User.js";
import PasswordRecovery from "../models/PasswordRecovery.js";
import { sendResetOtp } from "../config/email.js";
import { authResponse } from "./authController.js";
import { issueOtp, readEmail, verifyOtp } from "../utils/emailVerification.js";
import { createOtp, hashSecret, matchesOtp, MINUTE, HOUR, OTP_VALIDITY, OTP_LOCKOUT, MAX_WRONG_ATTEMPTS, EMAIL_VERIFICATION_PURPOSE } from "../utils/otp.js";

const RESET_CODE = "password-reset-code";
const RESET_GRANT = "password-reset-grant";
const MAX_RESENDS = 5;
const COOKIE = "gfxPasswordReset";
const confirmation = "If this email is registered, a code has been sent.";
const incorrect = "Incorrect code. Please try again.";
const expired = "This code has expired. Resend OTP to get a new one.";
const locked = "Too many incorrect codes. Verification is locked for 15 minutes.";
const expiredGrant = "Your password reset session has expired. Request a new code.";
// Legacy accounts without a stored role can already log in as store users.
const storeRole = { $in: ["user", null] };

const addressKey = (email) => hashSecret("password-recovery-address", "", email);
const versionOf = (user) => user.sessionVersion ?? 0;
const versionFilter = (version) => version === 0 ? { $in: [0, null] } : version;

export function logResetRequestError(error) {
  const code = typeof error?.code === "string" && /^[A-Z_]{2,40}$/.test(error.code) ? error.code : undefined;
  const responseCode = Number.isInteger(error?.responseCode) && error.responseCode >= 400 && error.responseCode <= 599
    ? error.responseCode : undefined;
  const command = ["CONN", "EHLO", "HELO", "STARTTLS", "AUTH", "AUTH PLAIN", "AUTH LOGIN", "MAIL FROM", "RCPT TO", "DATA"]
    .find((step) => step === error?.command);
  // Raw SMTP responses can contain addresses, authentication data, or message contents.
  console.error("Password reset code request failed", { code, responseCode, command });
}

function cookieOptions(req) {
  const secure = req.secure || process.env.NODE_ENV === "production" || process.env.CLIENT_URL?.startsWith("https://") === true;
  return {
    httpOnly: true,
    secure,
    sameSite: secure ? "none" : "lax",
    partitioned: secure,
    path: `${req.baseUrl}/password-reset/password`,
  };
}

export async function requestResetCode(req, res) {
  const email = readEmail(req.body.email).toLowerCase();
  if (!email) return res.status(400).json({ message: "Enter a valid email" });
  const key = addressKey(email);
  const user = await User.findOne({ email, role: storeRole }).select("+emailVerification -password");

  while (true) {
    const now = Date.now();
    const state = await PasswordRecovery.findOneAndUpdate({ _id: key }, {
      $setOnInsert: { revision: randomUUID(), deleteAt: new Date(now + HOUR) },
    }, { upsert: true, new: true });
    const attempts = state.resendAttempts.filter((time) => time > now - HOUR);
    const resendAt = Math.max(
      (state.lastSentAt || 0) + MINUTE,
      attempts.length >= MAX_RESENDS ? attempts[0] + HOUR : 0,
      state.blockedUntil || 0,
    );
    const respond = (expiresAt, nextSendAt) => res.status(202).json({
      message: confirmation,
      expiresAt,
      resendAt: nextSendAt,
      blockedUntil: state.blockedUntil || 0,
    });
    if (resendAt > now) return respond(state.expiresAt || 0, resendAt);

    const purpose = user?.emailVerified === false ? EMAIL_VERIFICATION_PURPOSE : RESET_CODE;
    const { code, hash } = createOtp(RESET_CODE, key, state.hash);
    const expiresAt = now + OTP_VALIDITY;
    const revision = randomUUID();
    if (state.lastSentAt > now - HOUR) attempts.push(now);
    const result = await PasswordRecovery.updateOne({ _id: key, revision: state.revision }, {
      $set: {
        accountId: user?._id ?? null,
        sessionVersion: user ? versionOf(user) : 0,
        purpose,
        hash: purpose === RESET_CODE ? hash : null,
        expiresAt,
        lastSentAt: now,
        resendAttempts: attempts,
        revision,
        deleteAt: new Date(now + HOUR),
      },
    });
    if (!result.modifiedCount) continue;

    if (purpose === EMAIL_VERIFICATION_PURPOSE) {
      await issueOtp(user, req.body.lang, { onDeliveryError: logResetRequestError });
    } else if (user) {
      try {
        await sendResetOtp(user.email, code, req.body.lang);
      } catch (error) {
        logResetRequestError(error);
        await PasswordRecovery.updateOne({ _id: key, hash }, { $unset: { hash: 1 } });
      }
    }
    return respond(expiresAt, attempts.length >= MAX_RESENDS ? attempts[0] + HOUR : now + MINUTE);
  }
}

export async function verifyResetCode(req, res) {
  const email = readEmail(req.body.email).toLowerCase();
  const { code } = req.body;
  if (!email) return res.status(400).json({ message: "Enter a valid email" });
  if (typeof code !== "string" || !/^\d{6}$/.test(code)) {
    return res.status(400).json({ message: "Enter all 6 digits." });
  }
  const key = addressKey(email);

  while (true) {
    const state = await PasswordRecovery.findById(key);
    const now = Date.now();
    if (state?.blockedUntil > now) return res.status(429).json({ message: locked, blockedUntil: state.blockedUntil });
    if (!state?.expiresAt || state.expiresAt <= now) return res.status(400).json({ message: expired, expired: true });

    const user = await User.findOne({ _id: state.accountId, email, role: storeRole }).select("+emailVerification -password");
    const signupOtp = user?.emailVerification;
    const signupMatch = state.purpose === EMAIL_VERIFICATION_PURPOSE && user?.emailVerified === false &&
      signupOtp?.expiresAt > now && !(signupOtp.pendingUntil > now) && !(signupOtp.blockedUntil > now) &&
      matchesOtp(EMAIL_VERIFICATION_PURPOSE, user._id, code, signupOtp.hash);
    const resetMatch = state.purpose === RESET_CODE && user && user.emailVerified !== false &&
      state.sessionVersion === versionOf(user) && matchesOtp(RESET_CODE, key, code, state.hash);
    const current = { _id: key, revision: state.revision, expiresAt: { $gt: now } };

    if (!signupMatch && !resetMatch) {
      const wrongAttempts = (state.blockedUntil ? 0 : state.wrongAttempts || 0) + 1;
      const blockedUntil = wrongAttempts >= MAX_WRONG_ATTEMPTS ? now + OTP_LOCKOUT : 0;
      const result = await PasswordRecovery.updateOne(current, {
        $set: { wrongAttempts, blockedUntil, revision: randomUUID() },
      });
      if (!result.modifiedCount) continue;
      return blockedUntil
        ? res.status(429).json({ message: locked, blockedUntil })
        : res.status(400).json({ message: incorrect });
    }

    const consumed = await PasswordRecovery.updateOne(current, {
      $set: { wrongAttempts: 0, blockedUntil: 0, revision: randomUUID() },
      $unset: { hash: 1, expiresAt: 1, accountId: 1, purpose: 1, sessionVersion: 1 },
    });
    if (!consumed.modifiedCount) continue;
    res.set("Cache-Control", "no-store");

    if (signupMatch) {
      const result = await verifyOtp(user, code);
      if (!result.user) return res.status(400).json({ message: expired, expired: true });
      return res.json({ session: authResponse(result.user) });
    }

    const token = randomBytes(32).toString("base64url");
    const grant = await User.updateOne({
      _id: user._id, email, role: storeRole, emailVerified: { $ne: false }, sessionVersion: versionFilter(state.sessionVersion),
    }, {
      $set: { passwordResetGrant: { hash: hashSecret(RESET_GRANT, key, token), expiresAt: Date.now() + OTP_VALIDITY } },
    });
    if (!grant.modifiedCount) return res.status(400).json({ message: expired, expired: true });
    res.cookie(COOKIE, token, { ...cookieOptions(req), maxAge: OTP_VALIDITY });
    return res.json({ ready: true });
  }
}

export async function setNewPassword(req, res) {
  const email = readEmail(req.body.email).toLowerCase();
  const token = req.headers.cookie?.match(/(?:^|;\s*)gfxPasswordReset=([A-Za-z0-9_-]{43})(?=;|$)/)?.[1];
  if (!email || !token) return res.status(401).json({ message: expiredGrant });

  const filter = {
    email,
    role: storeRole,
    emailVerified: { $ne: false },
    "passwordResetGrant.hash": hashSecret(RESET_GRANT, addressKey(email), token),
    "passwordResetGrant.expiresAt": { $gt: Date.now() },
  };
  const user = await User.findOne(filter);
  if (!user) return res.status(401).json({ message: expiredGrant });

  const { password, confirmPassword } = req.body;
  if (typeof password !== "string" || [...password].length < 8) {
    return res.status(400).json({ message: "New password must be at least 8 characters." });
  }
  if (Buffer.byteLength(password) > 72) return res.status(400).json({ message: "New password is too long." });
  if (password !== confirmPassword) return res.status(400).json({ message: "Passwords do not match" });
  if (await bcrypt.compare(password, user.password)) {
    return res.status(400).json({ message: "New password must differ from your old password." });
  }

  const hashed = await bcrypt.hash(password, 10);
  const result = await User.updateOne({ ...filter, _id: user._id, "passwordResetGrant.expiresAt": { $gt: Date.now() } }, {
    $set: { password: hashed },
    $inc: { sessionVersion: 1 },
    $unset: { passwordResetGrant: 1 },
  });
  if (!result.modifiedCount) return res.status(401).json({ message: expiredGrant });
  res.clearCookie(COOKIE, cookieOptions(req));
  res.json({ message: "Password changed. Please log in with your new password." });
}
