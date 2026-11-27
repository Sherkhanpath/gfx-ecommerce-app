import mongoose from "mongoose";

// One recovery record per keyed address, including addresses without an account.
const schema = new mongoose.Schema({
  _id: String,
  accountId: mongoose.Schema.Types.ObjectId,
  sessionVersion: Number,
  purpose: String,
  hash: String,
  expiresAt: Number,
  lastSentAt: Number,
  resendAttempts: [Number],
  wrongAttempts: Number,
  blockedUntil: Number,
  revision: String,
  deleteAt: { type: Date, expires: 0 },
});

export default mongoose.model("PasswordRecovery", schema);
