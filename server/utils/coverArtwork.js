import sharp from "sharp";

const WIDTH = 1000;
const HEIGHT = 2000;
const FORMATS = ["jpeg", "png", "webp"];
const INVALID_ARTWORK = "Choose a valid JPG, PNG or WEBP image.";

export async function prepareCoverArtwork(buffer) {
  try {
    const image = sharp(buffer);
    const { format, orientation, autoOrient, pages } = await image.metadata();
    if (!FORMATS.includes(format)) return { error: INVALID_ARTWORK };
    const { width, height } = autoOrient;
    if (width < 800 || height < 1600) {
      return { error: "Cover design must be at least 800 × 1600 px." };
    }

    if (width === WIDTH && height === HEIGHT && (!orientation || orientation === 1) && !(pages > 1)) {
      // Decode to verify the pixels and keep artwork the browser has already fitted.
      await image.raw().toBuffer();
      return { buffer };
    }

    const fitted = image.autoOrient().resize(WIDTH, HEIGHT, { fit: "cover", position: "centre" });
    return { buffer: await fitted.toFormat(format, format === "png" ? {} : { quality: 95 }).toBuffer() };
  } catch {
    return { error: INVALID_ARTWORK };
  }
}
