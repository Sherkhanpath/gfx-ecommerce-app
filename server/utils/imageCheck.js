import multer from "multer";

// Server-side picture checks: by real content (first bytes) and by extension, not only by mimetype.
// A file is accepted when EITHER the extension OR the bytes say an allowed type.
const EXT_TYPE = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp" };
export const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"];
export const MB = 1024 * 1024;

// PNG 89 50 4E 47, JPEG FF D8 FF, WebP "RIFF....WEBP"
export function sniffType(buf) {
  if (!buf || buf.length < 4) return "";
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return "image/png";
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf.length >= 12 && buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") return "image/webp";
  return "";
}

const extType = (name) => EXT_TYPE[String(name).split(".").pop().toLowerCase()] || "";

// Returns an error message, or "" when the file is fine
export function fileProblem(file, allowed) {
  const bySniff = sniffType(file.buffer);
  const byExt = extType(file.originalname);
  if (allowed.includes(bySniff) || allowed.includes(byExt)) return "";
  const detected = bySniff || (file.mimetype !== "application/octet-stream" ? file.mimetype : "") || "an unknown type";
  const only = allowed.length === 1 ? "Only PNG" : "Only JPG, PNG or WebP";
  return `${file.originalname} was detected as ${detected}. ${only} files are allowed`;
}

/**
 * Builds the multer middleware for a set of fields.
 *   fields: [{ name, maxCount?, allowed?, maxBytes? }]   (allowed defaults to JPG/PNG/WebP, maxBytes to 5 MB)
 * The mimetype is not trusted (browsers often send application/octet-stream), so multer accepts the file
 * and the real check runs right after on its bytes and extension.
 */
export function imageUpload(fields, { single = false } = {}) {
  const spec = Object.fromEntries(fields.map((f) => [f.name, { allowed: f.allowed || IMAGE_TYPES, maxBytes: f.maxBytes || 5 * MB }]));
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: Math.max(...Object.values(spec).map((s) => s.maxBytes)) },
  });
  const run = single
    ? upload.single(fields[0].name)
    : upload.fields(fields.map((f) => ({ name: f.name, maxCount: f.maxCount || 1 })));

  return (req, res, next) =>
    run(req, res, (err) => {
      if (err) {
        const message = err.code === "LIMIT_FILE_SIZE" ? "File is too large" : err.message;
        return res.status(400).json({ message });
      }
      const files = single ? (req.file ? [req.file] : []) : Object.values(req.files || {}).flat();
      for (const f of files) {
        const { allowed, maxBytes } = spec[f.fieldname];
        const bad = fileProblem(f, allowed);
        if (bad) return res.status(400).json({ message: bad });
        if (f.size > maxBytes) return res.status(400).json({ message: `${f.originalname} must be ${maxBytes / MB} MB or smaller` });
      }
      next();
    });
}
