import bcrypt from "bcryptjs";
import User from "../models/User.js";

// On startup: make sure the admin from .env (ADMIN_EMAIL / ADMIN_PASSWORD) exists with role "admin".
// The password in .env is the source of truth; it is stored hashed.
export default async function ensureAdmin() {
  const email = String(process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) {
    console.log("Admin not created: set ADMIN_EMAIL and ADMIN_PASSWORD in .env");
    return;
  }
  let user = await User.findOne({ email });
  if (!user) {
    await User.create({ name: "Admin", email, password: await bcrypt.hash(password, 10), role: "admin" });
    console.log(`Admin account created: ${email}`);
    return;
  }
  const same = await bcrypt.compare(password, user.password);
  if (user.role !== "admin" || !same) {
    user.role = "admin";
    if (!same) user.password = await bcrypt.hash(password, 10);
    await user.save();
    console.log(`Admin account updated: ${email}`);
  }
}
