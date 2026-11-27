import { v2 as cloudinary } from "cloudinary";

// Credentials come from .env (CLOUDINARY_CLOUD_NAME / _API_KEY / _API_SECRET)
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

// Uploads an in-memory file buffer to a Cloudinary folder (default "products"). Resolves { url, publicId }.
export const uploadImage = (buffer, folder = "products") =>
  new Promise((resolve, reject) => {
    cloudinary.uploader
      .upload_stream({ folder, resource_type: "image" }, (err, result) =>
        err ? reject(err) : resolve({ url: result.secure_url, publicId: result.public_id })
      )
      .end(buffer);
  });

export const deleteImage = (publicId) => (publicId ? cloudinary.uploader.destroy(publicId).catch(() => {}) : null);

// Videos (reels): same idea, resource_type "video". Resolves { url, publicId }.
export const uploadVideo = (buffer, folder) =>
  new Promise((resolve, reject) => {
    cloudinary.uploader
      .upload_stream({ folder, resource_type: "video" }, (err, result) =>
        err ? reject(err) : resolve({ url: result.secure_url, publicId: result.public_id })
      )
      .end(buffer);
  });

export const deleteVideo = (publicId) =>
  publicId ? cloudinary.uploader.destroy(publicId, { resource_type: "video" }).catch(() => {}) : null;
