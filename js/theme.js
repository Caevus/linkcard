// Theme resolution: turns an outlets.yaml Theme spec into concrete colors and type for the Card renderer.
import { TYPEFACES } from "./fonts.js";

const rgb = (h) => {
  h = h.replace(/^#/, "");
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
};
const mix = (a, b, t) => a.map((v, i) => Math.round(v * (1 - t) + b[i] * t));
const lum = (c) => {
  const [r, g, b] = c.map((v) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contrast = (a, b) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
export const css = (c) => `rgb(${c[0]},${c[1]},${c[2]})`;
export const channels = (color) => color.match(/\d+/g).map(Number); // of a color written by css()

const DARK_ICON = "#2b2b2b", LIGHT_ICON = "#ffffff";
const DARK_TYPE = "#111111"; // a name set in type on a light accent, and the dark edge of Bar

/**
 * The color of type on a block of the accent color: the Card's own color or white, whichever reads there as large
 * type, else near-black.
 */
function onAccent(accent, background) {
  const light = [background, [255, 255, 255]].find((c) => lum(c) > 0.5 && contrast(c, accent) >= 3);
  return css(light ?? rgb(DARK_TYPE));
}

/** Colors, type, and Layout options of the new design. Colors are ready for the canvas. */
function resolveDesign(spec) {
  const bg = rgb(spec.background), fg = rgb(spec.text), accent = rgb(spec.accent);
  const face = TYPEFACES[spec.font] ?? TYPEFACES["american-sans"];
  // a face may set its black headlines tighter
  const type = spec.weight === "black" && face.black ? { ...face, ...face.black } : face;
  return {
    layout: spec.layout,
    detail: spec.detail,
    align: spec.align, // of the logo, the rules, and the Outlet name
    headlineAlign: spec.headlineAlign,
    logoSize: spec.logoSize,
    siteIcon: spec.siteIcon,
    type,
    weight: type.weights[spec.weight],
    background: css(bg),
    text: css(fg),
    accent: css(accent),
    onAccent: onAccent(accent, bg),
    darkEdge: css(rgb(DARK_TYPE)), // under a Bar
    lightEdge: css(rgb(LIGHT_ICON)), // the same, white, for a Card that is not
    barRule: css(mix(bg, fg, 0.43)), // the fine lines under a Bar
    rule: css(mix(bg, accent, 0.48)), // the fine line of Printed
    paleRule: css(mix(bg, fg, 0.12)), // the full-width line under Nameplate's short underline
    footRule: css(mix(bg, fg, 0.22)), // the line above the footer of Open
    footer: {
      ink: css(mix(bg, fg, 0.7)),
      background: css(bg),
      icon: contrast(rgb(LIGHT_ICON), bg) > contrast(rgb(DARK_ICON), bg) ? LIGHT_ICON : DARK_ICON,
    },
  };
}

/**
 * Resolve a Theme spec (see outlet-registry.js) to colors and style flags. A spec of the new design has a
 * `layout`, and so does its Theme.
 */
export function resolveTheme(spec) {
  if (spec.layout) return resolveDesign(spec);
  let weight = spec.weight;
  weight = weight === true ? "bold" : weight === false ? "regular" : String(weight).toLowerCase();
  if (!["regular", "bold", "black"].includes(weight)) weight = "bold";

  const bg = rgb(spec.background), fg = rgb(spec.text), accent = rgb(spec.accent);
  let label;
  if (spec.nameColor) {
    label = rgb(spec.nameColor); // explicit choice: used exactly as given
  } else {
    label = accent; // darken until it reads against the background
    for (let i = 0; i < 10 && contrast(label, bg) < 3; i++) label = mix(label, [0, 0, 0], 0.15);
  }
  const white = [255, 255, 255], black = [0, 0, 0];
  return {
    bg, fg, accent, label, weight,
    serif: spec.serif,
    band: spec.band,
    dark: lum(bg) < 0.2,
    onBand: contrast(white, accent) >= contrast(black, accent) ? white : black,
    muted: mix(fg, bg, 0.4),
    rule: mix(bg, fg, 0.15),
  };
}
