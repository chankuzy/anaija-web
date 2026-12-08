// One decoder for every photo path. Older WebKit (iOS 16) rejects createImageBitmap's "from-image" option,
// so we fall back to an <img> decode, which also reads formats the bitmap API refuses (HEIC, AVIF, GIF, BMP).
const FALLBACK_MAX_EDGE = 4096; // stay well under iOS canvas limits

export async function decodeBitmap(src: Blob): Promise<ImageBitmap> {
  try {
    return await createImageBitmap(src, { imageOrientation: "from-image" });
  } catch {
    /* fall through to the <img> path */
  }
  const url = URL.createObjectURL(src);
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    const nw = img.naturalWidth;
    const nh = img.naturalHeight;
    if (!nw || !nh) throw new Error("Empty image");
    const s = Math.min(1, FALLBACK_MAX_EDGE / Math.max(nw, nh));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(nw * s));
    c.height = Math.max(1, Math.round(nh * s));
    const ctx = c.getContext("2d");
    if (!ctx) throw new Error("Canvas unavailable");
    ctx.drawImage(img, 0, 0, c.width, c.height); // the browser applies EXIF orientation when drawing an <img>
    return await createImageBitmap(c);
  } finally {
    URL.revokeObjectURL(url);
  }
}
