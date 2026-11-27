import mongoose from "mongoose";

// Named counters (used for the product SKU numbers)
const counterSchema = new mongoose.Schema({ _id: String, seq: { type: Number, default: 0 } });

export default mongoose.model("Counter", counterSchema);
