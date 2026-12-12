import mongoose from "mongoose";

const emailVerificationSchema = new mongoose.Schema({
  deliveryEmail: String,
  hash: String,
  expiresAt: Number,
  resendAt: Number,
  resendAttempts: { type: [Number], default: undefined },
  wrongAttempts: Number,
  blockedUntil: Number,
  pendingUntil: Number,
  revision: String,
}, { _id: false });

const passwordChangeAttemptsSchema = new mongoose.Schema({
  failures: { type: [Number], default: undefined },
  blockedUntil: Number,
  revision: String,
}, { _id: false });

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true, lowercase: true },
    password: { type: String, required: true }, // stored hashed
    emailVerified: Boolean,
    emailVerification: { type: emailVerificationSchema, select: false },
    sessionVersion: Number,
    passwordChangeAttempts: { type: passwordChangeAttemptsSchema, select: false },
    passwordResetGrant: {
      type: new mongoose.Schema({ hash: String, expiresAt: Number }, { _id: false }),
      select: false,
    },
    role: { type: String, enum: ["user", "admin"], default: "user" },
    photo: { url: String, publicId: String }, // profile photo (Cloudinary), empty = first-letter circle
  },
  { timestamps: true }
);

export default mongoose.model("User", userSchema);
