import mongoose from "mongoose";

// Transparent PNG phone-case outline for one model
const modelTemplateSchema = new mongoose.Schema(
  {
    modelId: { type: String, required: true, unique: true },
    template: {
      url: { type: String, default: "" },
      publicId: { type: String, default: "" }, // Cloudinary id, used to delete the file
    },
    coverApproval: {
      type: new mongoose.Schema({
        version: { type: String, required: true },
        // Normalized PNG frame stores the original rim and camera. The mask is the printable opening.
        frame: { type: Buffer, required: true },
        printMask: { type: Buffer, required: true },
        bounds: {
          left: Number, top: Number, width: Number, height: Number,
        },
      }, { _id: false }),
      select: false,
    },
  },
  { timestamps: true }
);

export default mongoose.model("ModelTemplate", modelTemplateSchema);
