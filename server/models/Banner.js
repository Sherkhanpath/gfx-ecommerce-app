import mongoose from "mongoose";

// One "hero" (top banner), one "customise" banner and up to 6 "slider" slides
const bannerSchema = new mongoose.Schema({
  type: { type: String, enum: ["hero", "slider", "customise"], required: true },
  image: {
    url: { type: String, required: true },
    publicId: { type: String, default: "" }, // Cloudinary id, used to delete the picture
  },
  heading: { type: String, default: "", trim: true },
  label: { type: String, default: "", trim: true },
  buttonText: { type: String, default: "", trim: true },
  order: { type: Number, default: 0 },
  visible: { type: Boolean, default: true },
  createdAt: { type: Date, default: Date.now },
});

export default mongoose.model("Banner", bannerSchema);
