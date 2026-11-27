import Banner from "../models/Banner.js";
import { deleteImage, uploadImage } from "../config/cloudinary.js";

const MAX_SLIDES = 6;
const FOLDER = "ecommerce/banners";
const isId = (id) => /^[a-f\d]{24}$/i.test(String(id));
const bySlideOrder = { order: 1, createdAt: 1 };

// Finds a slide by id. Returns { slide } or { status, message } for a 400 / 404 reply.
async function findSlide(id) {
  if (!isId(id)) return { status: 400, message: "Invalid slide id" };
  const slide = await Banner.findOne({ _id: id, type: "slider" });
  return slide ? { slide } : { status: 404, message: "Slide not found" };
}

// GET /api/banners  (public: visible items only)
export const getBanners = async (req, res) => {
  const [hero, customise, slides] = await Promise.all([
    Banner.findOne({ type: "hero", visible: true }),
    Banner.findOne({ type: "customise", visible: true }),
    Banner.find({ type: "slider", visible: true }).sort(bySlideOrder),
  ]);
  res.json({ hero, slides, customise });
};

// GET /api/banners/admin/all  (admin: hidden items too)
export const getAdminBanners = async (req, res) => {
  const [hero, customise, slides] = await Promise.all([
    Banner.findOne({ type: "hero" }),
    Banner.findOne({ type: "customise" }),
    Banner.find({ type: "slider" }).sort(bySlideOrder),
  ]);
  res.json({ hero, slides, customise });
};

// Single-image banners (hero, customise): only one of each type exists.
// Save = create it, or replace its image and delete the old one from Cloudinary.
const saveSingle = (type) => async (req, res) => {
  if (!req.file) return res.status(400).json({ message: "Picture is required" });
  const image = await uploadImage(req.file.buffer, FOLDER);
  const banner = await Banner.findOne({ type });
  if (!banner) return res.json(await Banner.create({ type, image }));
  const old = banner.image?.publicId;
  banner.image = image;
  await banner.save();
  await deleteImage(old);
  res.json(banner);
};

const toggleSingle = (type) => async (req, res) => {
  const banner = await Banner.findOne({ type });
  if (!banner) return res.status(404).json({ message: "Banner not found" });
  banner.visible = !banner.visible;
  res.json(await banner.save());
};

const deleteSingle = (type) => async (req, res) => {
  const banner = await Banner.findOne({ type });
  if (!banner) return res.status(404).json({ message: "Banner not found" });
  await deleteImage(banner.image?.publicId);
  await banner.deleteOne();
  res.json({ message: "Banner deleted" });
};

// PUT /api/banners/hero | /customise  (admin, multipart: image)
export const saveHero = saveSingle("hero");
export const saveCustomise = saveSingle("customise");
// PATCH /api/banners/hero/visibility | /customise/visibility  (admin)
export const toggleHero = toggleSingle("hero");
export const toggleCustomise = toggleSingle("customise");
// DELETE /api/banners/customise  (admin)
export const deleteCustomise = deleteSingle("customise");

// POST /api/banners/slides  (admin, multipart: image, heading, label, buttonText)
export const addSlide = async (req, res) => {
  const heading = String(req.body.heading || "").trim();
  if (!heading) return res.status(400).json({ message: "Heading is required" });
  if (!req.file) return res.status(400).json({ message: "Picture is required" });
  if ((await Banner.countDocuments({ type: "slider" })) >= MAX_SLIDES) {
    return res.status(400).json({ message: "Maximum 6 slides allowed" });
  }
  const last = await Banner.findOne({ type: "slider" }).sort({ order: -1 });
  const image = await uploadImage(req.file.buffer, FOLDER);
  const slide = await Banner.create({
    type: "slider",
    image,
    heading,
    label: String(req.body.label || "").trim(),
    buttonText: String(req.body.buttonText || "").trim(),
    order: last ? last.order + 1 : 0, // goes to the end
  });
  res.status(201).json(slide);
};

// PUT /api/banners/slides/:id  (admin; image optional: no file = keep the current picture)
export const updateSlide = async (req, res) => {
  const { slide, status, message } = await findSlide(req.params.id);
  if (!slide) return res.status(status).json({ message });
  const heading = String(req.body.heading ?? slide.heading).trim();
  if (!heading) return res.status(400).json({ message: "Heading is required" });
  slide.heading = heading;
  if (req.body.label !== undefined) slide.label = String(req.body.label).trim();
  if (req.body.buttonText !== undefined) slide.buttonText = String(req.body.buttonText).trim();
  let old;
  if (req.file) {
    old = slide.image?.publicId;
    slide.image = await uploadImage(req.file.buffer, FOLDER);
  }
  await slide.save();
  await deleteImage(old);
  res.json(slide);
};

// PATCH /api/banners/slides/:id/visibility  (admin)
export const toggleSlide = async (req, res) => {
  const { slide, status, message } = await findSlide(req.params.id);
  if (!slide) return res.status(status).json({ message });
  slide.visible = !slide.visible;
  res.json(await slide.save());
};

// PATCH /api/banners/slides/reorder  (admin, body { ids: [...] }) - ids must be all the slides
export const reorderSlides = async (req, res) => {
  const { ids } = req.body;
  if (!Array.isArray(ids) || !ids.every(isId) || new Set(ids).size !== ids.length) {
    return res.status(400).json({ message: "ids must be a list of valid slide ids" });
  }
  const slides = await Banner.find({ type: "slider" }).select("_id");
  const known = new Set(slides.map((s) => String(s._id)));
  if (ids.length !== known.size || !ids.every((id) => known.has(String(id)))) {
    return res.status(400).json({ message: "ids must include every slide exactly once" });
  }
  await Banner.bulkWrite(ids.map((id, order) => ({ updateOne: { filter: { _id: id }, update: { order } } })));
  res.json(await Banner.find({ type: "slider" }).sort(bySlideOrder));
};

// DELETE /api/banners/slides/:id  (admin)
export const deleteSlide = async (req, res) => {
  const { slide, status, message } = await findSlide(req.params.id);
  if (!slide) return res.status(status).json({ message });
  await deleteImage(slide.image?.publicId);
  await slide.deleteOne();
  res.json({ message: "Slide deleted" });
};
