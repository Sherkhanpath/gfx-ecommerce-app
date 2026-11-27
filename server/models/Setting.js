import mongoose from "mongoose";

// Single-document site settings: the Instagram profile and which home modules are shown
const settingSchema = new mongoose.Schema({
  // Modules created by the admin from the Add Product form
  customModules: [{ _id: false, key: { type: String, required: true }, title: { type: String, required: true } }],
  // Home / Customize page: one entry per module, in the order shown to users. titleEn "" = the module's own title.
  moduleConfig: [
    {
      _id: false,
      key: { type: String, required: true },
      titleEn: { type: String, default: "", trim: true },
      titleHi: { type: String, default: "", trim: true },
      visible: { type: Boolean, default: true },
      limit: { type: Number, default: 8, min: 1 }, // products shown in the module
    },
  ],
  instagramUrl: { type: String, default: "", trim: true },
  // true = visible on the user side. Admin turns a whole home module on or off.
  sections: {
    top: { type: Boolean, default: true },
    nameVibe: { type: Boolean, default: true },
    deal: { type: Boolean, default: true },
    all: { type: Boolean, default: true }, // the "All Products" module
    coupleCase: { type: Boolean, default: true }, // the "Couple Case" module (own page + navbar link)
    nameCase: { type: Boolean, default: true }, // the "Name Case" module (own page + navbar link)
    reels: { type: Boolean, default: true },
  },
});

export default mongoose.model("Setting", settingSchema);
