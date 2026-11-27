import mongoose from "mongoose";

// A phone-case cover: artwork only (flat design). Separate from products, never shown as a product.
const coverSchema = new mongoose.Schema(
  {
    image: {
      url: { type: String, required: true },
      publicId: { type: String, default: "" }, // Cloudinary id, used to delete the picture
    },
    name: { type: String, required: true, trim: true },
    oldRate: { type: Number, required: true },
    newRate: { type: Number, required: true },
    discount: { type: Number, default: 0 }, // whole number %, calculated on the server
    models: { type: [String], default: [] }, // model ids from data/devices.json
    visible: { type: Boolean, default: true },
  },
  { timestamps: { createdAt: true, updatedAt: true } }
);

// Multikey index: covers of one model, and the grouped counts per model
coverSchema.index({ models: 1 });

export default mongoose.model("Cover", coverSchema);
