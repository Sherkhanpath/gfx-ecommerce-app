import mongoose from "mongoose";

// One Instagram-style reel shown on the home page (max 8)
const reelSchema = new mongoose.Schema({
  video: {
    url: { type: String, required: true },
    publicId: { type: String, default: "" }, // Cloudinary id, used to delete the video
  },
  poster: { type: String, default: "" }, // still frame (video url with .jpg)
  link: { type: String, default: "", trim: true }, // optional instagram.com reel link
  order: { type: Number, default: 0 },
  visible: { type: Boolean, default: true },
  createdAt: { type: Date, default: Date.now },
});

export default mongoose.model("Reel", reelSchema);
