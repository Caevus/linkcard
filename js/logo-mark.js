// A logo at the head of a Card, sized so that wide, tall, and square ones look equally large.
import { loadImage } from "./images.js";

const VECTOR_WIDTH = 1600; // a vector file has a small nominal size, so it is rastered this wide
const INK = 24; // a pixel no more opaque than this (of 255) is margin

const trims = new Map();

/** The image with its transparent margins cut off, on a canvas, or null if nothing of it can be read. */
function trim(img, src) {
  const up = /\.svg(\?|$)/i.test(src) ? VECTOR_WIDTH / img.naturalWidth : 1;
  const whole = document.createElement("canvas");
  whole.width = Math.round(img.naturalWidth * up);
  whole.height = Math.round(img.naturalHeight * up);
  const ctx = whole.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, whole.width, whole.height);
  let data;
  try { data = ctx.getImageData(0, 0, whole.width, whole.height).data; } catch { return null; }

  let left = whole.width, top = whole.height, right = 0, bottom = 0;
  for (let y = 0; y < whole.height; y++) {
    for (let x = 0; x < whole.width; x++) {
      if (data[(y * whole.width + x) * 4 + 3] <= INK) continue;
      left = Math.min(left, x);
      right = Math.max(right, x + 1);
      top = Math.min(top, y);
      bottom = y + 1;
    }
  }
  if (!bottom) return null;

  const out = document.createElement("canvas");
  out.width = right - left;
  out.height = bottom - top;
  out.getContext("2d").drawImage(whole, -left, -top);
  return out;
}

/** The trimmed logo of a path or link (cached), or null if it fails to load or to be read. */
function trimmedLogo(src) {
  if (!trims.has(src)) trims.set(src, loadImage(src).then((img) => img && trim(img, src)));
  return trims.get(src);
}

/**
 * The logo at its size for a Layout, or null if there is none to show. `area` is the visual area it aims for,
 * in square pixels, and `maxWidth` and `maxHeight` are the Layout's room. `wide` multiplies the area of a logo
 * at least four times as wide as it is tall. Returns a mark, as outletMark does (outlet-mark.js).
 */
export async function logoMark(src, { area, maxWidth, maxHeight, wide = 1 }) {
  const image = src ? await trimmedLogo(src) : null;
  if (!image) return null;
  const aspect = image.width / image.height;
  // Equal area at an aspect of 6. Compact logos get a little more, because the lettering inside them is small.
  const ideal = Math.sqrt((aspect >= 4 ? area * wide : area) / 6) * (6 / aspect) ** 0.58;
  const h = Math.min(ideal, maxHeight, maxWidth / aspect);
  const width = Math.round(h * aspect), height = Math.round(h);
  return {
    width,
    height,
    drop: 0,
    draw(ctx, x, y) {
      ctx.save();
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(image, Math.round(x), Math.round(y), width, height);
      ctx.restore();
    },
  };
}
