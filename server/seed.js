import "dotenv/config";
import mongoose from "mongoose";
import connectDB from "./config/db.js";
import ensureAdmin from "./utils/ensureAdmin.js";

// Run with: npm run seed
// Creates/updates only the admin user from ADMIN_EMAIL / ADMIN_PASSWORD in .env. No products are inserted.
await connectDB();
await ensureAdmin();
await mongoose.disconnect();
