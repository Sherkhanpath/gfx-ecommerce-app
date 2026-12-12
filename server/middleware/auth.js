import jwt from "jsonwebtoken";
import User from "../models/User.js";

// Protect routes: expects header "Authorization: Bearer <token>"
export const protect = async (req, res, next) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    return res.status(401).json({ message: "Not authorized, no token" });
  }
  try {
    const decoded = jwt.verify(header.split(" ")[1], process.env.JWT_SECRET);
    if (!decoded.id || decoded.purpose === "email-verification") {
      return res.status(401).json({ message: "Not authorized, token invalid" });
    }
    req.user = await User.findById(decoded.id).select("-password");
    if (!req.user) return res.status(401).json({ message: "User not found" });
    if (req.user.emailVerified === false) return res.status(401).json({ message: "Verify your email to continue." });
    if (req.user.role !== "admin" && (decoded.sessionVersion ?? 0) !== (req.user.sessionVersion ?? 0)) {
      return res.status(401).json({ message: "Not authorized, token invalid" });
    }
    req.adminToken = decoded.admin === true; // issued by POST /api/auth/admin-login (2 hours)
    next();
  } catch {
    res.status(401).json({ message: "Not authorized, token invalid" });
  }
};

// Use after protect: only the admin (role "admin" AND a token from the admin login) continues, others get 403
export const adminOnly = (req, res, next) => {
  if (req.user?.role !== "admin" || !req.adminToken) return res.status(403).json({ message: "Not allowed" });
  next();
};
