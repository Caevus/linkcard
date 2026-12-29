// The Card's typefaces: woff2 files stored in fonts/, each loaded when a Card first needs its letters.
import { inTime } from "./late.js";

/**
 * The parts of a typeface beyond its Latin file, each a file of its own, by the characters it holds (Google
 * Fonts' own division). Where two hold a character, the earlier one is loaded.
 */
const SUBSETS = {
  "latin-ext":
    "U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF",
  "cyrillic":
    "U+0301, U+0400-045F, U+0490-0491, U+04B0-04B1, U+2116",
  "cyrillic-ext":
    "U+0460-052F, U+1C80-1C8A, U+20B4, U+2DE0-2DFF, U+A640-A69F, U+FE2E-FE2F",
  "greek":
    "U+0370-0377, U+037A-037F, U+0384-038A, U+038C, U+038E-03A1, U+03A3-03FF",
  "greek-ext":
    "U+1F00-1FFF",
  "vietnamese":
    "U+0102-0103, U+0110-0111, U+0128-0129, U+0168-0169, U+01A0-01A1, U+01AF-01B0, U+0300-0301, U+0303-0304, U+0308-0309, U+0323, U+0329, U+1EA0-1EF9, U+20AB",
};

/** What the Latin file of every typeface holds. */
const LATIN =
  "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD";

/**
 * The typefaces by `font` setting. `stack` is the CSS font list, with the system fonts that stand in for a face
 * that fails to load or lacks a character. `leading` and `tracking` (em) set the headline; `weights` are the
 * numeric weights of the `weight` setting. The heaviest one also sets an Outlet name. `black`, where a face has
 * it, replaces the headline settings at that weight. `subsets` names the files it has beyond Latin, and `borrow`
 * the typefaces that set a whole text with letters it lacks.
 */
export const TYPEFACES = {
  "news-serif": {
    family: "LinkCard Source Serif", file: "source-serif.woff2", range: "400 700",
    subsets: ["latin-ext", "cyrillic", "cyrillic-ext", "greek", "vietnamese"],
    borrow: ["neutral-sans"],
    stack: '"LinkCard Source Serif", Georgia, "Times New Roman", serif',
    leading: 1.1, tracking: -0.012, weights: { regular: 600, bold: 700, black: 700 },
  },
  "reading-serif": {
    family: "LinkCard Newsreader", file: "newsreader.woff2", range: "600 700",
    subsets: ["latin-ext", "vietnamese"],
    borrow: ["news-serif", "neutral-sans"],
    stack: '"LinkCard Newsreader", Georgia, "Times New Roman", serif',
    leading: 1.1, tracking: -0.01, weights: { regular: 600, bold: 700, black: 700 },
  },
  "neutral-sans": {
    family: "LinkCard Inter", file: "inter.woff2", range: "400 800",
    subsets: ["latin-ext", "cyrillic", "cyrillic-ext", "greek", "greek-ext", "vietnamese"],
    borrow: [],
    stack: '"LinkCard Inter", Arial, Helvetica, sans-serif',
    leading: 1.08, tracking: -0.033, weights: { regular: 600, bold: 700, black: 800 },
  },
  "geometric-sans": {
    family: "LinkCard Jost", file: "jost.woff2", range: "500 800",
    subsets: ["latin-ext", "cyrillic"],
    borrow: ["neutral-sans"],
    stack: '"LinkCard Jost", Futura, "Century Gothic", Arial, sans-serif',
    leading: 1.08, tracking: -0.018, weights: { regular: 600, bold: 700, black: 800 },
    black: { leading: 1.05, tracking: -0.025 },
  },
  // the face of the page's own type, under a name of its own, so that neither changes the other
  "display-serif": {
    family: "LinkCard Fraunces", file: "fraunces.woff2", range: "400 700",
    subsets: [],
    borrow: ["news-serif", "neutral-sans"],
    stack: '"LinkCard Fraunces", Georgia, "Times New Roman", serif',
    leading: 1.08, tracking: -0.012, weights: { regular: 500, bold: 700, black: 700 },
  },
  "american-sans": {
    family: "LinkCard Libre Franklin", file: "libre-franklin.woff2", range: "700 800",
    subsets: ["latin-ext", "cyrillic", "cyrillic-ext", "vietnamese"],
    borrow: ["neutral-sans"],
    stack: '"LinkCard Libre Franklin", "Franklin Gothic Medium", Arial, Helvetica, sans-serif',
    leading: 1.08, tracking: -0.022, weights: { regular: 700, bold: 700, black: 800 },
  },
};

/** Every footer is set in Inter. */
export const FOOTER_FACE = TYPEFACES["neutral-sans"];

const rangesOf = (list) => list.split(",").map((range) => {
  const [from, to] = range.trim().slice(2).split("-");
  return [parseInt(from, 16), parseInt(to ?? from, 16)];
});
const holds = (ranges, code) => ranges.some(([from, to]) => code >= from && code <= to);
const latin = rangesOf(LATIN);
const subsetRanges = Object.entries(SUBSETS).map(([name, list]) => [name, rangesOf(list)]);

/**
 * For each character of `text` beyond Latin that any subset holds, the names of those subsets. Characters no
 * stored file holds, such as Chinese or Arabic ones, are left to the device.
 */
function beyondLatin(text) {
  return [...new Set(text)].map((char) => char.codePointAt(0)).filter((code) => !holds(latin, code))
    .map((code) => subsetRanges.filter(([, ranges]) => holds(ranges, code)).map(([name]) => name))
    .filter((names) => names.length);
}

/**
 * The typeface that sets `text`: `face`, or the first it borrows from that has every letter, so that no word
 * mixes two.
 */
export function faceFor(face, text) {
  const needed = beyondLatin(text);
  return [face, ...face.borrow.map((key) => TYPEFACES[key])]
    .find((f) => needed.every((names) => names.some((name) => f.subsets.includes(name)))) ?? face;
}

const loads = new Map();

/** Loads one file of a face: the Latin one, or the named subset. Resolves to whether it can be used. */
function loadFile({ family, file, range }, subset) {
  const name = subset ? file.replace(".woff2", `-${subset}.woff2`) : file;
  if (!loads.has(name)) {
    const url = new URL(`../fonts/${name}`, import.meta.url).href;
    const descriptors = { weight: range, ...(subset && { unicodeRange: SUBSETS[subset] }) };
    const face = new FontFace(family, `url("${url}")`, descriptors);
    loads.set(name, face.load().then(
      () => { document.fonts.add(face); return true; },
      () => { loads.delete(name); return false; }, // so that a later Card tries again
    ));
  }
  return loads.get(name);
}

/** The files `text` needs of the typeface that sets it. */
function loadText([face, text]) {
  const chosen = faceFor(face, text);
  const subsets = new Set(beyondLatin(text).map((names) => names.find((name) => chosen.subsets.includes(name))));
  subsets.delete(undefined);
  return [loadFile(chosen), ...[...subsets].map((subset) => loadFile(chosen, subset))];
}

/**
 * Loads what each [typeface, text] pair needs. Resolves when every file is usable, has failed, or has taken too
 * long. It never rejects.
 */
export function loadFaces(texts) {
  return Promise.all(texts.flatMap(loadText).map(inTime));
}
