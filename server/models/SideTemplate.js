import mongoose from "mongoose";

// Real side-view picture of a phone case, one per kind: "apple", "samsung" or "generic" (fallback for every other brand)
const sideTemplateSchema = new mongoose.Schema(
  {
    kind: { type: String, required: true, unique: true, enum: ["apple", "samsung", "generic"] },
    template: {
      url: { type: String, default: "" },
      publicId: { type: String, default: "" },
    },
  },
  { timestamps: true }
);

export default mongoose.model("SideTemplate", sideTemplateSchema);
