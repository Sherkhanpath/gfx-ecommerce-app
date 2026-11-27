import multer from "multer";

// Keeps one video ("video" field) in memory: MP4 / WebM, max 15 MB
const MAX_MB = 15;
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_MB * 1024 * 1024 },
  fileFilter: (req, file, cb) =>
    ["video/mp4", "video/webm"].includes(file.mimetype)
      ? cb(null, true)
      : cb(new Error("Only MP4 or WebM videos are allowed")),
});

// Wraps multer so its errors become a 400 JSON message
export default (req, res, next) =>
  upload.single("video")(req, res, (err) => {
    if (!err) return next();
    const message = err.code === "LIMIT_FILE_SIZE" ? `Video must be ${MAX_MB} MB or smaller` : err.message;
    res.status(400).json({ message });
  });
