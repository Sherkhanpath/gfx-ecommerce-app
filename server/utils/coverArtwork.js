import sharp from "sharp";

const WIDTH = 1000;
const HEIGHT = 2000;
const FORMATS = ["jpeg", "png", "webp"];
const INVALID_ARTWORK = "Choose a valid JPG, PNG or WEBP image.";

function artworkProblem({ format, autoOrient }) {
  if (!FORMATS.includes(format)) return INVALID_ARTWORK;
  if (autoOrient.width < 800 || autoOrient.height < 1600) return "Cover design must be at least 800 × 1600 px.";
  return "";
}

export async function coverArtworkProblem(buffer) {
  try {
    return artworkProblem(await sharp(buffer, { limitInputPixels: 25_000_000 }).metadata());
  } catch {
    return INVALID_ARTWORK;
  }
}

export async function prepareCoverArtwork(buffer) {
  try {
    const image = sharp(buffer);
    const metadata = await image.metadata();
    const error = artworkProblem(metadata);
    if (error) return { error };
    const { format, orientation, autoOrient, pages } = metadata;
    const { width, height } = autoOrient;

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
