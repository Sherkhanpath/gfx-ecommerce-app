import mongoose from "mongoose";

// Transparent PNG phone-case outline for one model
const modelTemplateSchema = new mongoose.Schema(
  {
    modelId: { type: String, required: true, unique: true },
    template: {
      url: { type: String, default: "" },
      publicId: { type: String, default: "" }, // Cloudinary id, used to delete the file
    },
  },
  { timestamps: true }
);

export default mongoose.model("ModelTemplate", modelTemplateSchema);
