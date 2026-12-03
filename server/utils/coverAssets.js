const MAX_BYTES = 10 * 1024 * 1024;

export async function downloadCoverAsset(source) {
  const url = new URL(source);
  const prefix = `/${process.env.CLOUDINARY_CLOUD_NAME}/image/upload/`;
  if (url.origin !== "https://res.cloudinary.com" || !url.pathname.startsWith(prefix)) {
    throw new Error("Image must be in the configured Cloudinary library");
  }
  const response = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(20000) });
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error(`Could not download the saved image (HTTP ${response.status})`);
  }
  const chunks = [];
  let bytes = 0;
  for await (const chunk of response.body) {
    bytes += chunk.length;
    if (bytes > MAX_BYTES) throw new Error("Saved image exceeds 10 MB");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks, bytes);
}
