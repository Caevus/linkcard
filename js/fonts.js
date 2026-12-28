// The Card's typefaces: woff2 files stored in fonts/, each loaded when a Card first needs it.

/** How long a Card waits for a font before it is drawn in a system font. */
const WAIT = 4000;

/**
 * The typefaces by `font` setting. `stack` is the CSS font list, with the system fonts that stand in for a face
 * that fails to load or lacks a character. `leading` and `tracking` (em) set the headline; `weights` are the
 * numeric weights of the `weight` setting. The heaviest one also sets an Outlet name. `black`, where a face has
 * it, replaces the headline settings at that weight.
 */
export const TYPEFACES = {
  "news-serif": {
    family: "LinkCard Source Serif", file: "source-serif.woff2", range: "400 700",
    stack: '"LinkCard Source Serif", Georgia, "Times New Roman", serif',
    leading: 1.1, tracking: -0.012, weights: { regular: 600, bold: 700, black: 700 },
  },
  "reading-serif": {
    family: "LinkCard Newsreader", file: "newsreader.woff2", range: "600 700",
    stack: '"LinkCard Newsreader", Georgia, "Times New Roman", serif',
    leading: 1.1, tracking: -0.01, weights: { regular: 600, bold: 700, black: 700 },
  },
  "neutral-sans": {
    family: "LinkCard Inter", file: "inter.woff2", range: "400 800",
    stack: '"LinkCard Inter", Arial, Helvetica, sans-serif',
    leading: 1.08, tracking: -0.033, weights: { regular: 600, bold: 700, black: 800 },
  },
  "geometric-sans": {
    family: "LinkCard Jost", file: "jost.woff2", range: "500 800",
    stack: '"LinkCard Jost", Futura, "Century Gothic", Arial, sans-serif',
    leading: 1.08, tracking: -0.018, weights: { regular: 600, bold: 700, black: 800 },
    black: { leading: 1.05, tracking: -0.025 },
  },
  "american-sans": {
    family: "LinkCard Libre Franklin", file: "libre-franklin.woff2", range: "700 800",
    stack: '"LinkCard Libre Franklin", "Franklin Gothic Medium", Arial, Helvetica, sans-serif',
    leading: 1.08, tracking: -0.022, weights: { regular: 700, bold: 700, black: 800 },
  },
};

/** Every footer is set in Inter. */
export const FOOTER_FACE = TYPEFACES["neutral-sans"];

const loads = new Map();

function loadFace({ family, file, range }) {
  if (!loads.has(file)) {
    const url = new URL(`../fonts/${file}`, import.meta.url).href;
    const face = new FontFace(family, `url("${url}")`, { weight: range });
    loads.set(file, face.load().then(
      () => { document.fonts.add(face); },
      () => { loads.delete(file); }, // so that a later Card tries again
    ));
  }
  return loads.get(file);
}

let redraw = () => {};

/** Sets what to call when a font arrives after a Card stopped waiting for it, so that the Card can be redrawn. */
export function onLateFont(fn) { redraw = fn; }

/** Resolves when every face is usable, has failed, or has taken too long. It never rejects. */
export function loadFaces(faces) {
  const all = Promise.all(faces.map(loadFace));
  let timer;
  const late = new Promise((done) => { timer = setTimeout(() => { all.then(() => redraw()); done(); }, WAIT); });
  return Promise.race([all, late]).then(() => clearTimeout(timer));
}
