import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import { deleteImage, uploadImage } from "../config/cloudinary.js";
import { findPendingUser, initialVerification, invalidVerification, issueOtp, readEmail, verificationToken, verifyOtp } from "../utils/emailVerification.js";

// User token: 7 days. Admin token (admin login only): 2 hours, marked with admin: true.
const makeToken = (user) => jwt.sign({ id: user._id, sessionVersion: user.sessionVersion ?? 0 }, process.env.JWT_SECRET, { expiresIn: "7d" });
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
