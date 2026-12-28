// The site's own icon, set beside the Outlet name. It comes from the article page, so it is untrusted: anything
// that can't be used safely is left out.
import { loadImage } from "./images.js";
import { contrast, channels } from "./theme.js";

const SMALLEST = 32; // a smaller icon is left out
const LARGEST = 4096; // so is one too large to be an icon, before it is decoded to pixels
const WORK = 256; // larger icons are examined and drawn from a copy this size
const UPSCALE = 1.5; // never drawn larger than this many times its own size
const WIDEST = 2; // times the capital height; a wider icon is made shorter
const TILE = [255, 255, 255]; // the light tile behind an icon that would vanish on a dark surface
const STANDS_OUT = 1.8; // contrast at which a pixel can be told from what is behind it
const ENOUGH = 0.08; // the share of the icon's box that must stand out for the icon to be seen

/**
 * The site icon for use on `surface` (a resolved Theme color), or null if the name should stand alone.
 * Returns { at(cap) }, which gives { width, height, draw(ctx, x, y) } for capitals `cap` tall, or null if the
 * icon would be too slight beside them. (x, y) is the top left corner.
 */
export async function loadSiteIcon(src, surface) {
  // the Collector captures the icon itself; anything else would make the page request it
  if (typeof src !== "string" || !src.startsWith("data:")) return null;
  const image = await loadImage(src);
  if (!image) return null;
  const { naturalWidth: w, naturalHeight: h } = image;
  if (Math.min(w, h) < SMALLEST || Math.max(w, h) > LARGEST) return null;
  try {
    return prepare(image, channels(surface));
  } catch {
    return null; // it could not be read back, so drawing it could stop the Card from being exported
  }
}

function prepare(image, surface) {
  const shrink = Math.min(1, WORK / Math.max(image.naturalWidth, image.naturalHeight));
  const copy = document.createElement("canvas");
  copy.width = Math.max(1, Math.round(image.naturalWidth * shrink));
  copy.height = Math.max(1, Math.round(image.naturalHeight * shrink));
  const work = copy.getContext("2d", { willReadFrequently: true });
  work.imageSmoothingQuality = "high";
  work.drawImage(image, 0, 0, copy.width, copy.height);
  const { data } = work.getImageData(0, 0, copy.width, copy.height);

  const box = inkBox(data, copy.width, copy.height);
  if (!box) return null; // fully transparent
  let tile = false;
  if (!showsOn(data, copy.width, box, surface)) {
    // a light tile rescues an icon on a dark surface; on a light one the tile itself would not show
    if (contrast(TILE, surface) < STANDS_OUT || !showsOn(data, copy.width, box, TILE)) return null;
    tile = true;
  }
  // the size of what shows, in the icon's own pixels
  const own = { width: box.width / shrink, height: box.height / shrink };

  return {
    at(cap) {
      const pad = tile ? cap * 0.12 : 0;
      const room = cap - pad * 2;
      const scale = Math.min(room / own.height, (room * WIDEST) / own.width, UPSCALE);
      const w = Math.round(own.width * scale), h = Math.round(own.height * scale);
      if (h < room / 2) return null; // a thin strip or a speck
      const width = Math.round(w + pad * 2), height = Math.round(h + pad * 2);
      return {
        width,
        height,
        draw(ctx, x, y) {
          ctx.save();
          if (tile) {
            ctx.fillStyle = `rgb(${TILE})`;
            ctx.beginPath();
            ctx.roundRect(Math.round(x), Math.round(y), width, height, cap * 0.14);
            ctx.fill();
          }
          ctx.imageSmoothingQuality = "high";
          ctx.drawImage(copy, box.x, box.y, box.width, box.height, Math.round(x + pad), Math.round(y + pad), w, h);
          ctx.restore();
        },
      };
    },
  };
}

/** The part of the image inside its transparent margins, or null if nothing is inside them. */
function inkBox(data, width, height) {
  let left = width, top = height, right = 0, bottom = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] <= 24) continue;
      left = Math.min(left, x);
      right = Math.max(right, x + 1);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y + 1);
    }
  }
  return right ? { x: left, y: top, width: right - left, height: bottom - top } : null;
}

/** Whether enough of the icon stands out from a plain `surface` it is laid on. */
function showsOn(data, width, box, surface) {
  let seen = 0;
  for (let y = box.y; y < box.y + box.height; y++) {
    for (let x = box.x; x < box.x + box.width; x++) {
      const i = (y * width + x) * 4, alpha = data[i + 3] / 255;
      const pixel = surface.map((under, c) => under + (data[i + c] - under) * alpha);
      if (contrast(pixel, surface) >= STANDS_OUT) seen++;
    }
  }
  return seen >= box.width * box.height * ENOUGH;
}
