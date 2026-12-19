import mongoose from "mongoose";

const accountDeletionSchema = new mongoose.Schema({
  reason: { type: String, required: true, trim: true, maxlength: 2000 },
  deletedAt: { type: Date, required: true, default: Date.now },
}, { versionKey: false });

export default mongoose.model("AccountDeletion", accountDeletionSchema);
