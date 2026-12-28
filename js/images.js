// Image loading for the Card: logos and site icons.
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
