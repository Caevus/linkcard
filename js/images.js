// Image loading and margins for the Card: logos and site icons.
const imageCache = new Map();

/** Load an image (cached per src, failures included); resolves null on any failure. Cross-origin requests are anonymous so the canvas stays exportable. */
export function loadImage(src) {
  if (!src) return Promise.resolve(null);
  if (!imageCache.has(src)) imageCache.set(src, fetchImage(src));
  return imageCache.get(src);
}

function fetchImage(src) {
  return new Promise((done) => {
    if (!src) return done(null);
    const img = new Image();
    if (!src.startsWith("data:")) img.crossOrigin = "anonymous";
    img.onload = () => done(img.naturalWidth ? img : null);
    img.onerror = () => done(null);
    try { img.src = new URL(src, document.baseURI).href; } catch { done(null); }
  });
}

/**
 * The image drawn at width x height on a canvas of its own, and the pixels read back from it: { canvas, data }.
 * `quality` is the smoothing of the resize. Throws if the pixels can't be read.
 */
export function readPixels(img, width, height, quality = "low") {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.imageSmoothingQuality = quality;
  ctx.drawImage(img, 0, 0, width, height);
  return { canvas, data: ctx.getImageData(0, 0, width, height).data };
}

const INK = 24; // a pixel no more opaque than this (of 255) is margin

/** The part of the image inside its transparent margins, or null if nothing is inside them. */
export function inkBox(data, width, height) {
  let left = width, top = height, right = 0, bottom = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] <= INK) continue;
      left = Math.min(left, x);
      right = Math.max(right, x + 1);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y + 1);
    }
  }
  return right ? { x: left, y: top, width: right - left, height: bottom - top } : null;
}
