import { randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import { sendOtp } from "../config/email.js";
import { createOtp, matchesOtp, MINUTE, HOUR, OTP_VALIDITY, OTP_LOCKOUT, MAX_WRONG_ATTEMPTS, EMAIL_VERIFICATION_PURPOSE as PURPOSE } from "./otp.js";

const MAX_RESENDS = 5;

export const invalidVerification = "Your verification session has expired. Log in to continue.";
const verificationBlocked = "Too many incorrect codes. Verification is locked for 15 minutes.";
const verificationBusy = "An email is being sent. Please try again in a moment.";

export function readEmail(value) {
  const email = typeof value === "string" ? value.trim() : "";
  return email.length <= 254 && /^[^\s@,;<>"\\:]+@[^\s@,;<>"\\:]+\.[^\s@,;<>"\\:]+$/u.test(email) ? email : "";
}

export const initialVerification = (deliveryEmail) => ({ deliveryEmail, revision: randomUUID() });

export function verificationToken(user) {
  return jwt.sign({ purpose: PURPOSE }, process.env.JWT_SECRET, { subject: String(user._id), expiresIn: "24h" });
}

export async function findPendingUser(token) {
  if (typeof token !== "string") return null;
  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return null;
  }
  if (decoded.purpose !== PURPOSE || !/^[a-f0-9]{24}$/i.test(decoded.sub)) return null;
  return User.findOne({ _id: decoded.sub, emailVerified: false, role: "user" }).select("+emailVerification -password");
}

function currentState(user) {
  return user.emailVerification.toObject();
}

function pendingFilter(user, revision) {
  return { _id: user._id, emailVerified: false, "emailVerification.revision": revision };
}

function changeState(user, revision, state, email) {
  return User.updateOne(pendingFilter(user, revision), {
    $set: { emailVerification: state, ...(email ? { email } : {}) },
  });
}

function quotaAvailableAt(attempts, now) {
  const recent = (attempts || []).filter((time) => time > now - HOUR);
  return recent.length >= MAX_RESENDS ? recent[0] + HOUR : 0;
}

function sendResult(state, status, message) {
  return {
    status,
    data: {
      email: state.deliveryEmail,
      expiresAt: state.expiresAt || 0,
      resendAt: Math.max(state.resendAt || 0, quotaAvailableAt(state.resendAttempts, Date.now()), state.blockedUntil || 0, state.pendingUntil || 0),
      blockedUntil: state.blockedUntil || 0,
      message,
    },
  };
}

export async function issueOtp(user, lang, { first = false, newEmail, onDeliveryError } = {}) {
  const state = currentState(user);
  const now = Date.now();
  const deliveryEmail = newEmail || state.deliveryEmail;
  const changingEmail = deliveryEmail !== state.deliveryEmail;
  if (state.pendingUntil > now) return sendResult(state, 409, verificationBusy);
  if (state.blockedUntil > now) return sendResult(state, 429, verificationBlocked);
  if (quotaAvailableAt(state.resendAttempts, now)) {
    return sendResult(state, 429, "You have reached the hourly resend limit. Try again later.");
  }
  if (!changingEmail && state.resendAt > now) {
    return sendResult(state, 429, "Please wait before requesting another code.");
  }

  // Reserve a send before SMTP so concurrent requests cannot send competing codes.
  const attempts = (state.resendAttempts || []).filter((time) => time > now - HOUR);
  if (!first) attempts.push(now);
  const reserved = { ...state, revision: randomUUID(), pendingUntil: now + 2 * MINUTE, resendAttempts: attempts };
  const reservation = await changeState(user, state.revision, reserved);
  if (!reservation.modifiedCount) return sendResult(state, 409, verificationBusy);

  const { code, hash } = createOtp(PURPOSE, user._id, state.hash);

  const release = { ...reserved, pendingUntil: undefined, revision: randomUUID() };
  try {
    await sendOtp(deliveryEmail, code, lang);
  } catch (error) {
    onDeliveryError?.(error);
    await changeState(user, reserved.revision, release);
    return sendResult(release, 503, "We couldn't send the email. Please try again.");
  }

  const sentAt = Date.now();
  const sent = { ...release, deliveryEmail, hash, expiresAt: sentAt + OTP_VALIDITY, resendAt: sentAt + MINUTE };
  try {
    const result = await changeState(user, reserved.revision, sent, changingEmail ? deliveryEmail.toLowerCase() : undefined);
    if (!result.modifiedCount) return sendResult(state, 409, verificationBusy);
  } catch (error) {
    await changeState(user, reserved.revision, release);
    if (error.code === 11000) return sendResult(release, 400, "Email already registered");
    throw error;
  }
  return sendResult(sent, 200);
}

export async function verifyOtp(user, code) {
  // Retry against the latest state if a concurrent request recorded an attempt first.
  while (user) {
    const state = currentState(user);
    const now = Date.now();
    if (state.blockedUntil > now) {
      return { status: 429, message: verificationBlocked, blockedUntil: state.blockedUntil };
    }
    if (state.pendingUntil > now) return { status: 409, message: verificationBusy };
    if (!state.hash || state.expiresAt <= now) {
      return { status: 400, message: "This code has expired. Resend OTP to get a new one." };
    }

    const filter = { ...pendingFilter(user, state.revision), "emailVerification.expiresAt": { $gt: now } };
    if (matchesOtp(PURPOSE, user._id, code, state.hash)) {
      const result = await User.updateOne(filter, { $set: { emailVerified: true }, $unset: { emailVerification: 1 } });
      if (result.modifiedCount) return { user };
    } else {
      const wrongAttempts = (state.blockedUntil ? 0 : state.wrongAttempts || 0) + 1;
      const blockedUntil = wrongAttempts >= MAX_WRONG_ATTEMPTS ? now + OTP_LOCKOUT : undefined;
      const next = { ...state, revision: randomUUID(), wrongAttempts, blockedUntil };
      const result = await User.updateOne(filter, { $set: { emailVerification: next } });
      if (result.modifiedCount) {
        return blockedUntil
          ? { status: 429, message: verificationBlocked, blockedUntil }
          : { status: 400, message: "Incorrect code. Please try again." };
      }
    }
    user = await User.findOne({ _id: user._id, emailVerified: false, role: "user" }).select("+emailVerification -password");
  }
  return { status: 401, message: invalidVerification };
}
