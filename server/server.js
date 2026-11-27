import "dotenv/config";
import express from "express";
import cors from "cors";
import connectDB from "./config/db.js";
import backfillProducts from "./utils/backfillProducts.js";
import ensureAdmin from "./utils/ensureAdmin.js";
import authRoutes from "./routes/authRoutes.js";
import productRoutes from "./routes/productRoutes.js";
import orderRoutes from "./routes/orderRoutes.js";
import paymentRoutes from "./routes/paymentRoutes.js";
import bannerRoutes from "./routes/bannerRoutes.js";
import reelRoutes from "./routes/reelRoutes.js";
import deviceRoutes from "./routes/deviceRoutes.js";
import coverRoutes from "./routes/coverRoutes.js";
import sectionRoutes from "./routes/sectionRoutes.js";
import moduleRoutes from "./routes/moduleRoutes.js";

const app = express();

// Only allow requests from the frontend URL
app.use(cors((req, callback) => callback(null, {
  origin: process.env.CLIENT_URL,
  credentials: /^\/api\/auth\/password-reset(?:\/|$)/i.test(req.path),
})));
app.use(express.json());

app.get("/", (req, res) => res.send("API is running"));
app.use("/api/auth", authRoutes);
app.use("/api/products", productRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/payment", paymentRoutes);
app.use("/api/banners", bannerRoutes);
app.use("/api/reels", reelRoutes);
app.use("/api/device", deviceRoutes);
app.use("/api/covers", coverRoutes);
app.use("/api/sections", sectionRoutes);
app.use("/api/modules", moduleRoutes);

// Fallback error handler
app.use((err, req, res, next) => {
  if (err.type === "entity.parse.failed" && /^\/api\/auth(?:\/|$)/i.test(req.path)) {
    return res.status(400).json({ message: "Something went wrong" });
  }
  console.error(err);
  res.status(err.status || 500).json({ message: err.message || "Server error" });
});

const PORT = process.env.PORT || 5000;
connectDB().then(async () => {
  await ensureAdmin();
  await backfillProducts();
  app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
});
