import { createHash, randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import AccountDeletion from "../models/AccountDeletion.js";
import { deleteImage, uploadImage } from "../config/cloudinary.js";
import { sendPasswordChangedEmail } from "../config/email.js";
import { findPendingUser, initialVerification, invalidVerification, issueOtp, readEmail, verificationToken, verifyOtp } from "../utils/emailVerification.js";

// User token: 7 days. Admin token (admin login only): 2 hours, marked with admin: true.
// Distinguish separate logins even when both tokens are issued in the same second.
const makeToken = (user) => jwt.sign({ id: user._id, sessionVersion: user.sessionVersion ?? 0 }, process.env.JWT_SECRET, { expiresIn: "7d", jwtid: randomUUID() });
const makeAdminToken = (id) => jwt.sign({ id, admin: true }, process.env.JWT_SECRET, { expiresIn: "2h" });

const publicUser = (user) => ({ _id: user._id, name: user.name, email: user.email, role: user.role, photo: user.photo?.url || "" });
export const authResponse = (user) => ({ token: makeToken(user), user: publicUser(user) });

function startVerification(res, user, result, status) {
  res.status(status).json({ verification: { ...result.data, token: verificationToken(user) } });
}

// POST /api/auth/signup (also /register). Always creates a normal user.
export const register = async (req, res) => {
  const { name, password, lang } = req.body;
  if (typeof name !== "string" || !name.trim() || typeof password !== "string" || !password || !req.body.email) {
    return res.status(400).json({ message: "Name, email and password are required" });
  }
  const deliveryEmail = readEmail(req.body.email);
  if (!deliveryEmail) return res.status(400).json({ message: "Enter a valid email" });
  const email = deliveryEmail.toLowerCase();
  if (await User.findOne({ email })) {
    return res.status(400).json({ message: "Email already registered" });
  }
  const hashed = await bcrypt.hash(password, 10);
  let user;
  try {
    user = await User.create({ name, email, password: hashed, role: "user", emailVerified: false, emailVerification: initialVerification(deliveryEmail) });
  } catch (error) {
    if (error.code === 11000) return res.status(400).json({ message: "Email already registered" });
    throw error;
  }
  startVerification(res, user, await issueOtp(user, lang, { first: true }), 201);
};

// POST /api/auth/login
export const login = async (req, res) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  const user = await User.findOne({ email }).select("+emailVerification");
  if (!user || !(await bcrypt.compare(String(req.body.password || ""), user.password))) {
    return res.status(401).json({ message: "Invalid email or password" });
  }
  // The admin account never signs in through the store
  if (user.role === "admin") return res.status(403).json({ message: "Please use the admin login" });
  if (user.emailVerified === false) {
    return startVerification(res, user, await issueOtp(user, req.body.lang), 202);
  }
  res.json(authResponse(user));
};

export const verifyEmail = async (req, res) => {
  const { token, code } = req.body;
  const user = await findPendingUser(token);
  if (!user) return res.status(401).json({ message: invalidVerification });
  if (typeof code !== "string" || !/^\d{6}$/.test(code)) {
    return res.status(400).json({ message: "Enter all 6 digits." });
  }
  const result = await verifyOtp(user, code);
  if (result.user) return res.json(authResponse(result.user));
  res.status(result.status).json({ message: result.message, blockedUntil: result.blockedUntil });
};

function respondToSend(res, result) {
  res.status(result.status).json({ verification: result.data, message: result.data.message });
}

export const resendOtp = async (req, res) => {
  const user = await findPendingUser(req.body.token);
  if (!user) return res.status(401).json({ message: invalidVerification });
  respondToSend(res, await issueOtp(user, req.body.lang));
};

export const changeEmail = async (req, res) => {
  const user = await findPendingUser(req.body.token);
  if (!user) return res.status(401).json({ message: invalidVerification });
  const newEmail = readEmail(req.body.email);
  if (!newEmail) return res.status(400).json({ message: "Enter a valid email" });
  if (await User.exists({ email: newEmail.toLowerCase(), _id: { $ne: user._id } })) {
    return res.status(400).json({ message: "Email already registered" });
  }
  respondToSend(res, await issueOtp(user, req.body.lang, { newEmail }));
};

// POST /api/auth/admin-login  (rate limited in the route). Only the admin account; returns a 2 hour token.
export const adminLogin = async (req, res) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  const user = await User.findOne({ email });
  // Same answer for an unknown email, a wrong password and a non-admin account
  if (!user || user.role !== "admin" || !(await bcrypt.compare(String(req.body.password || ""), user.password))) {
    return res.status(401).json({ message: "Email or password is incorrect" });
  }
  res.json({ token: makeAdminToken(user._id), user: publicUser(user) });
};

// GET /api/auth/me (protected)
export const getMe = (req, res) => res.json({ user: publicUser(req.user) });

const PASSWORD_CHANGE_WINDOW = 15 * 60_000;
const MAX_PASSWORD_CHANGE_FAILURES = 5;

function passwordChangeLocked(res, blockedUntil) {
  res.set("Retry-After", String(Math.max(1, Math.ceil((blockedUntil - Date.now()) / 1000))));
  return res.status(429).json({ message: "Too many incorrect current passwords. Try again in 15 minutes." });
}

function customerFilter(user) {
  const version = user.sessionVersion ?? 0;
  return {
    _id: user._id,
    role: { $in: ["user", null] },
    emailVerified: { $ne: false },
    sessionVersion: version === 0 ? { $in: [0, null] } : version,
  };
}

// Both sensitive operations share the account's current-password retry limit.
async function withCurrentPassword(req, res, onMatch) {
  if (req.user.role === "admin" || req.adminToken) return res.status(403).json({ message: "Not allowed" });
  const { currentPassword } = req.body ?? {};
  const account = customerFilter(req.user);

  while (true) {
    const user = await User.findOne(account).select("password +passwordChangeAttempts");
    if (!user) return res.status(401).json({ message: "Not authorized, token invalid" });
    const attempts = user.passwordChangeAttempts;
    if (attempts?.blockedUntil > Date.now()) return passwordChangeLocked(res, attempts.blockedUntil);
    if (typeof currentPassword !== "string" || !currentPassword) {
      return res.status(400).json({ message: "Current password is required." });
    }

    // Both writes check the same revision so parallel requests share the account's limit.
    const unchanged = { ...account, password: user.password, "passwordChangeAttempts.revision": attempts?.revision ?? null };
    if (!(await bcrypt.compare(currentPassword, user.password))) {
      const now = Date.now();
      const failures = (attempts?.failures ?? []).filter((time) => time > now - PASSWORD_CHANGE_WINDOW);
      failures.push(now);
      const blockedUntil = failures.length >= MAX_PASSWORD_CHANGE_FAILURES ? now + PASSWORD_CHANGE_WINDOW : 0;
      const result = await User.updateOne(unchanged, {
        $set: { passwordChangeAttempts: { failures, blockedUntil, revision: randomUUID() } },
      });
      if (!result.modifiedCount) continue;
      if (blockedUntil) return passwordChangeLocked(res, blockedUntil);
      return res.status(400).json({ message: "Current password is incorrect." });
    }

    // Retry if a concurrent password update changed the revision.
    if (await onMatch(unchanged) !== false) return;
  }
}

// PUT /api/auth/me/password (protected)
export const changePassword = (req, res) =>
  withCurrentPassword(req, res, async (unchanged) => {
    const { newPassword, confirmNewPassword, lang } = req.body;
    // Match the signup form's minimum and reject input bcrypt would truncate.
    if (typeof newPassword !== "string" || newPassword.length < 6) {
      return res.status(400).json({ message: "Password must be at least 6 characters" });
    }
    if (Buffer.byteLength(newPassword) > 72) return res.status(400).json({ message: "New password is too long." });
    if (newPassword !== confirmNewPassword) return res.status(400).json({ message: "Passwords do not match" });
    if (await bcrypt.compare(newPassword, unchanged.password)) {
      return res.status(400).json({ message: "New password must differ from your old password." });
    }

    const password = await bcrypt.hash(newPassword, 10);
    const sessionVersion = (req.user.sessionVersion ?? 0) + 1;
    const token = makeToken({ _id: req.user._id, sessionVersion });
    const updated = await User.findOneAndUpdate(unchanged, {
      $set: { password, sessionVersion },
      $unset: { passwordChangeAttempts: 1, passwordResetGrant: 1 },
    }, { new: true }).select("email");
    if (!updated) return false;

    res.set("Cache-Control", "no-store").json({ message: "Password changed successfully", token });
    void sendPasswordChangedEmail(updated.email, lang).catch(() => {
      console.error("Password change confirmation email failed");
    });
  });

// The proof has no login id, so it cannot be used as a bearer token.
const deletionAudience = "account-deletion";
const sessionDigest = (req) => createHash("sha256").update(req.headers.authorization).digest("hex");

export const verifyDeletionPassword = (req, res) =>
  withCurrentPassword(req, res, () => {
    const proof = jwt.sign({}, process.env.JWT_SECRET, {
      audience: deletionAudience, subject: sessionDigest(req), expiresIn: "5m",
    });
    res.set("Cache-Control", "no-store").json({ proof });
  });

export async function deleteAccount(req, res) {
  if (req.user.role === "admin" || req.adminToken) return res.status(403).json({ message: "Not allowed" });
  const { proof, reason } = req.body ?? {};
  try {
    jwt.verify(proof, process.env.JWT_SECRET, {
      algorithms: ["HS256"], audience: deletionAudience, subject: sessionDigest(req),
    });
  } catch {
    return res.status(400).json({ expired: true, message: "Please verify your password again." });
  }
  if (typeof reason !== "string" || !reason.trim()) {
    return res.status(400).json({ message: "Please enter a reason." });
  }
  if (reason.length > 2000) return res.status(400).json({ message: "Reason must be 2,000 characters or fewer." });

  // protect loads the user for every request, so removal revokes all sessions at commit.
  const deleted = await User.db.transaction(async (session) => {
    const result = await User.deleteOne(customerFilter(req.user), { session });
    if (!result.deletedCount) return false;
    await AccountDeletion.create([{ reason: reason.trim() }], { session });
    return true;
  });
  if (!deleted) return res.status(401).json({ message: "Not authorized, token invalid" });
  res.json({ message: "Your account has been deleted." });
}

// PUT /api/auth/me/photo (protected, multipart: image). Sets or replaces the logged-in user's own photo.
export const uploadPhoto = async (req, res) => {
  if (!req.file) return res.status(400).json({ message: "Picture is required" });
  const photo = await uploadImage(req.file.buffer, "ecommerce/profiles");
  const old = req.user.photo?.publicId;
  req.user.photo = photo;
  await req.user.save();
  await deleteImage(old);
  res.json({ user: publicUser(req.user) });
};

// DELETE /api/auth/me/photo (protected). Removes the logged-in user's own photo.
export const removePhoto = async (req, res) => {
  const old = req.user.photo?.publicId;
  req.user.photo = undefined;
  await req.user.save();
  await deleteImage(old);
  res.json({ user: publicUser(req.user) });
};
