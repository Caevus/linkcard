// A logo at the head of a Card, sized so that wide, tall, and square ones look equally large.
import { loadImage, readPixels, inkBox } from "./images.js";
import { inTime } from "./late.js";

const VECTOR_WIDTH = 1600; // a vector file has a small nominal size, so it is rastered this wide
const LARGE = 1.5; // how much taller and wider the `large` logo size is than a Layout's usual one

const trims = new Map();

/** The image with its transparent margins cut off, on a canvas, or null if nothing of it can be read. */
function trim(img, src) {
  const up = /\.svg(\?|$)/i.test(src) ? VECTOR_WIDTH / img.naturalWidth : 1;
  let whole, data;
  try {
    ({ canvas: whole, data } = readPixels(img, Math.round(img.naturalWidth * up), Math.round(img.naturalHeight * up)));
  } catch { return null; }

  const box = inkBox(data, whole.width, whole.height);
  if (!box) return null; // fully transparent

  const out = document.createElement("canvas");
  out.width = box.width;
  out.height = box.height;
  out.getContext("2d").drawImage(whole, -box.x, -box.y);
  return out;
}

/** The trimmed logo of a path or link (cached, as a promise), or null if it fails to load or to be read. */
function trimmedLogo(src) {
  if (!trims.has(src)) trims.set(src, loadImage(src).then((img) => img && trim(img, src)));
  return trims.get(src);
}

/** The trimmed logo, or null if there is none to show, or none yet (see late.js). */
export function loadLogo(src) {
  return src ? inTime(trimmedLogo(src)) : Promise.resolve(null);
}

/**
 * The logo at its size for a Layout, or null if there is none to show, or none yet (see late.js). `area` is the
 * visual area it aims for, in square pixels, and `maxWidth` and `maxHeight` are the Layout's room. `wide`
 * multiplies the area of a logo at least four times as wide as it is tall. `large` scales the area and the height
 * limit up, but not the width limit. Returns a mark, as outletMark does (outlet-mark.js), with `needsRoom` set if
 * `large` was asked for.
 */
export async function logoMark(src, { area, maxWidth, maxHeight, wide = 1, large = false }) {
  const image = await loadLogo(src);
  if (!image) return null;
  const aspect = image.width / image.height;
  if (large) {
    area *= LARGE ** 2;
    maxHeight *= LARGE;
  }
  // Equal area at an aspect of 6. Compact logos get a little more, because the lettering inside them is small.
  const ideal = Math.sqrt((aspect >= 4 ? area * wide : area) / 6) * (6 / aspect) ** 0.58;
  const h = Math.min(ideal, maxHeight, maxWidth / aspect);
  const width = Math.round(h * aspect), height = Math.round(h);
  return {
    width,
    height,
    drop: 0,
    needsRoom: large,
    draw(ctx, x, y) {
      ctx.save();
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(image, Math.round(x), Math.round(y), width, height);
      ctx.restore();
    },
  };
}
