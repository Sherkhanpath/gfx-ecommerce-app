import Reel from "../models/Reel.js";
import Setting from "../models/Setting.js";
import { deleteVideo, uploadVideo } from "../config/cloudinary.js";

const MAX_REELS = 8;
const FOLDER = "ecommerce/reels";
const isId = (id) => /^[a-f\d]{24}$/i.test(String(id));
const byOrder = { order: 1, createdAt: 1 };

// true for an https URL on instagram.com (or a subdomain such as www.instagram.com)
const isInstagramUrl = (value) => {
  try {
    const u = new URL(value);
    return u.protocol === "https:" && (u.hostname === "instagram.com" || u.hostname.endsWith(".instagram.com"));
  } catch {
    return false;
  }
};

// Poster = the video url with the extension changed to .jpg (Cloudinary makes a frame on the fly)
const posterOf = (url) => url.replace(/\.[a-z0-9]+$/i, ".jpg");

const getInstagramUrl = async () => (await Setting.findOne())?.instagramUrl || "";

// Reads the optional "link" field. Returns { link } or { error }. Empty = no link.
const readLink = (value) => {
  const link = String(value || "").trim();
  if (link && !isInstagramUrl(link)) return { error: "Reel link must be an https://instagram.com link" };
  return { link };
};

// Finds a reel by id. Returns { reel } or { status, message } for a 400 / 404 reply.
async function findReel(id) {
  if (!isId(id)) return { status: 400, message: "Invalid reel id" };
  const reel = await Reel.findById(id);
  return reel ? { reel } : { status: 404, message: "Reel not found" };
}

// GET /api/reels  (public: visible reels only)
export const getReels = async (req, res) => {
  const [instagramUrl, reels] = await Promise.all([getInstagramUrl(), Reel.find({ visible: true }).sort(byOrder)]);
  res.json({ instagramUrl, reels });
};

// GET /api/reels/admin/all  (admin: hidden reels too)
export const getAdminReels = async (req, res) => {
  const [instagramUrl, reels] = await Promise.all([getInstagramUrl(), Reel.find().sort(byOrder)]);
  res.json({ instagramUrl, reels });
};

// PUT /api/reels/settings  (admin, body { instagramUrl })
export const saveSettings = async (req, res) => {
  const instagramUrl = String(req.body.instagramUrl || "").trim();
  if (!isInstagramUrl(instagramUrl)) {
    return res.status(400).json({ message: "Enter a valid https://instagram.com link" });
  }
  const setting = await Setting.findOneAndUpdate({}, { instagramUrl }, { new: true, upsert: true });
  res.json({ instagramUrl: setting.instagramUrl });
};

// POST /api/reels  (admin, multipart: video, link)
export const addReel = async (req, res) => {
  if (!req.file) return res.status(400).json({ message: "Video is required" });
  const { link, error } = readLink(req.body.link);
  if (error) return res.status(400).json({ message: error });
  if ((await Reel.countDocuments()) >= MAX_REELS) {
    return res.status(400).json({ message: "Maximum 8 reels allowed" });
  }
  const last = await Reel.findOne().sort({ order: -1 });
  const video = await uploadVideo(req.file.buffer, FOLDER);
  const reel = await Reel.create({
    video,
    poster: posterOf(video.url),
    link,
    order: last ? last.order + 1 : 0, // goes to the end
  });
  res.status(201).json(reel);
};

// PUT /api/reels/:id  (admin; video optional: no file = keep the current video)
export const updateReel = async (req, res) => {
  const { reel, status, message } = await findReel(req.params.id);
  if (!reel) return res.status(status).json({ message });
  if (req.body.link !== undefined) {
    const { link, error } = readLink(req.body.link);
    if (error) return res.status(400).json({ message: error });
    reel.link = link;
  }
  let old;
  if (req.file) {
    old = reel.video?.publicId;
    reel.video = await uploadVideo(req.file.buffer, FOLDER);
    reel.poster = posterOf(reel.video.url);
  }
  await reel.save();
  await deleteVideo(old);
  res.json(reel);
};

// PATCH /api/reels/:id/visibility  (admin)
export const toggleReel = async (req, res) => {
  const { reel, status, message } = await findReel(req.params.id);
  if (!reel) return res.status(status).json({ message });
  reel.visible = !reel.visible;
  res.json(await reel.save());
};

// PATCH /api/reels/reorder  (admin, body { ids: [...] }) - ids must be all the reels
export const reorderReels = async (req, res) => {
  const { ids } = req.body;
  if (!Array.isArray(ids) || !ids.every(isId) || new Set(ids).size !== ids.length) {
    return res.status(400).json({ message: "ids must be a list of valid reel ids" });
  }
  const reels = await Reel.find().select("_id");
  const known = new Set(reels.map((r) => String(r._id)));
  if (ids.length !== known.size || !ids.every((id) => known.has(String(id)))) {
    return res.status(400).json({ message: "ids must include every reel exactly once" });
  }
  await Reel.bulkWrite(ids.map((id, order) => ({ updateOne: { filter: { _id: id }, update: { order } } })));
  res.json(await Reel.find().sort(byOrder));
};

// DELETE /api/reels/:id  (admin)
export const deleteReel = async (req, res) => {
  const { reel, status, message } = await findReel(req.params.id);
  if (!reel) return res.status(status).json({ message });
  await deleteVideo(reel.video?.publicId);
  await reel.deleteOne();
  res.json({ message: "Reel deleted" });
};
