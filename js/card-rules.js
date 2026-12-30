// The rules every Card follows, whatever its Layout: size, margins, headline, and footer.
import { breakLines, graphemesOf, mostThatFit } from "./line-breaker.js";
import { FOOTER_FACE, faceFor } from "./fonts.js";
import { writingOf } from "./writing.js";

export const W = 1200, H = 630;
export const MARGIN = 64;
export const WIDTH = W - MARGIN * 2;
export const HEADLINE_BOTTOM = 522; // no headline goes below this, so none touches the footer

const HEAD_MAX = 96, HEAD_MIN = 52;
// capitals look larger than small letters of the same size and run wider, so they may go smaller before a cut
const CAPITALS_MIN = 46;
const FOOT_BASE = H - 50;
const ICON = 48; // the LinkCard icon
const ICON_LEFT = W - MARGIN - ICON;

/**
 * Set up canvas type. Letter spacing is in em; a browser that lacks it on a canvas goes without. `writing` is
 * that of the whole text being set (writing.js): it sets the direction, and adds the device fonts, which are
 * used bold and unspaced, since spacing would pull Arabic letters apart.
 */
export function setType(ctx, type, weight, size, tracking = 0, writing) {
  let { stack } = type;
  if (writing?.fonts) {
    stack = stack.replace(",", `, ${writing.fonts},`); // after the stored face, which still sets what it has
    weight = 700; // not heavier: Windows has no heavier Hebrew or Arabic, and swaps in a serif
    tracking = 0;
  }
  ctx.font = `${weight} ${size}px ${stack}`;
  if ("lang" in ctx) ctx.lang = writing?.lang || "inherit";
  ctx.direction = writing?.rtl ? "rtl" : "ltr";
  if ("letterSpacing" in ctx) ctx.letterSpacing = `${tracking * size}px`;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
}

/** Width of the text's ink: letter spacing adds a trailing gap to the measured width. */
export const widthOf = (ctx, text) => ctx.measureText(text).width - (parseFloat(ctx.letterSpacing) || 0);

/** The text, cut by characters and ended with "…" if it is wider than maxWidth. */
export function cutToWidth(ctx, text, maxWidth) {
  if (widthOf(ctx, text) <= maxWidth) return text;
  const chars = graphemesOf(text);
  const cutAt = (n) => `${chars.slice(0, n).join("").trimEnd()}…`;
  return cutAt(mostThatFit(chars.length, (n) => widthOf(ctx, cutAt(n)) <= maxWidth));
}

// Large type needs less leading and takes tighter spacing: 0 at 40px, 1 from 72px up.
const display = (size) => Math.min(1, Math.max(0, (size - 40) / 32));

/** Type settings of a headline at one size. */
function setHeadlineType(ctx, theme, type, writing, size) {
  const { tracking } = type;
  const spacing = tracking < 0 ? tracking * (0.35 + 0.65 * display(size)) : tracking;
  setType(ctx, type, theme.weight, size, spacing, writing);
}

// Chinese, Japanese, and Korean fill their square, so their lines need more air
const SQUARE_LEADING = 1.25;

/**
 * Size and break the headline to fit maxWidth x maxHeight. The Layout places it with drawHeadline.
 * With `fewerLines`, fewer and wider lines are preferred to larger type.
 */
export function fitHeadline(ctx, theme, text, { maxWidth = WIDTH, maxHeight, fewerLines = false }) {
  const type = faceFor(theme.type, text);
  const writing = writingOf(text);
  let leading = type.leading + (theme.headlineAlign === "center" ? 0.04 : 0);
  if (/^(ja|ko|zh)/.test(writing.lang)) leading = Math.max(leading, SQUARE_LEADING);
  const measure = (size) => {
    setHeadlineType(ctx, theme, type, writing, size);
    const widths = new Map();
    let cap = ctx.measureText("H").actualBoundingBoxAscent;
    let descent = ctx.measureText("gpy").actualBoundingBoxDescent;
    let lineHeight = Math.round(size * (leading + 0.1 * (1 - display(size))));
    if (writing.tall) {
      // make room for the text's own tallest and deepest letters, between lines and above and below the block
      const ink = ctx.measureText(text);
      cap = Math.max(cap, ink.actualBoundingBoxAscent);
      descent = Math.max(descent, ink.actualBoundingBoxDescent);
      lineHeight = Math.max(lineHeight, Math.ceil(ink.actualBoundingBoxAscent + ink.actualBoundingBoxDescent + size * 0.04));
    }
    return {
      cap,
      descent,
      lineHeight,
      width: (s) => {
        if (!widths.has(s)) widths.set(s, widthOf(ctx, s));
        return widths.get(s);
      },
    };
  };
  ctx.save();
  const fit = breakLines(text, {
    measure, maxWidth, maxHeight, fewerLines,
    maxSize: HEAD_MAX, minSize: theme.headlineCase === "upper" ? CAPITALS_MIN : HEAD_MIN,
    centered: theme.headlineAlign === "center",
  });
  ctx.restore();
  return { ...fit, type, writing };
}

/**
 * Draw a fitted headline with `top` at the first line's cap height, centered or left-aligned by the Theme's
 * `headlineAlign`. A headline that reads right to left is right-aligned instead of left-aligned. At the side it
 * starts from, an opening quotation mark hangs in the margin.
 */
export function drawHeadline(ctx, theme, fit, top) {
  const centered = theme.headlineAlign === "center";
  ctx.save();
  setHeadlineType(ctx, theme, fit.type, fit.writing, fit.size);
  ctx.fillStyle = theme.text;
  const { rtl } = fit.writing;
  let y = top + fit.cap;
  for (const line of fit.lines) {
    const hang = /^[“‘„”«"']/.test(line) ? ctx.measureText(line[0]).width * 0.85 : 0;
    let x = MARGIN - hang;
    if (centered) x = (W - widthOf(ctx, line)) / 2;
    else if (rtl) x = W - MARGIN - widthOf(ctx, line) + hang;
    ctx.fillText(line, x, y);
    y += fit.lineHeight;
  }
  ctx.restore();
}

/* ---------- footer ---------- */
// The LinkCard letterform of icons/linkcard.svg, in that file's 400-unit coordinates. It is centered on
// (200, 200) and LETTER_HEIGHT tall.
const LETTER_HEIGHT = 330;
const LETTER = [
  {
    matrix: [11.748217, 0, 0, 11.748217, -2074.484014, -1965.764105],
    path: "M194.543,168.601L184.378,168.601L180.521,174.119L181.327,174.241L182.181,173.02L186.722,173.02C185.534,173.997 184.688,175.478 184.183,177.464L184.183,195.31L180.741,200.095L197.552,200.095L202.191,192.625C198.952,191.144 197.438,188.906 197.65,185.911L199.31,184.202L198.529,183.836L194.281,188.401C194.541,192.076 196.112,194.46 198.993,195.554L185.355,195.554C186.624,194.562 187.699,193.056 188.578,191.038L188.675,173.045L190.409,173.045L194.543,168.601ZM189.603,177.171L189.627,190.354C189.693,193.105 188.936,194.619 187.357,194.895C189.587,194.895 190.702,193.413 190.702,190.447L190.702,177.298C190.702,174.415 191.678,172.549 193.631,171.702C191.043,172.32 189.701,174.143 189.603,177.171Z",
  },
  {
    matrix: [1, 0, 0, 1, 0, -20],
    path: "M236.837,135.575L207.993,118.784L295.822,81.854L297.782,171.056L268.459,153.608L207.993,219.163L207.993,166.391L236.837,135.575Z",
  },
];

/** The LinkCard icon: a rounded square of `color` with the letterform in the background color. */
function drawIcon(ctx, x, y, color, background) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, ICON, ICON, ICON * 0.17);
  ctx.fill();
  ctx.translate(x + ICON / 2, y + ICON / 2);
  ctx.scale((ICON * 0.76) / LETTER_HEIGHT, (ICON * 0.76) / LETTER_HEIGHT);
  ctx.translate(-200, -200);
  ctx.transform(1.060565, 0, 0, 0.891892, 15.879565, 21.621622);
  ctx.fillStyle = background;
  for (const { matrix, path } of LETTER) {
    ctx.save();
    ctx.transform(...matrix);
    ctx.fill(new Path2D(path));
    ctx.restore();
  }
  ctx.restore();
}

/** Date in bold, a divider, and the domain at the left; the LinkCard icon at the right. */
export function drawFooter(ctx, { date, domain }, { footer }) {
  const end = ICON_LEFT - 24; // text is cut before it reaches the icon
  let x = MARGIN;
  ctx.save();
  ctx.fillStyle = footer.ink;
  if (date) {
    setType(ctx, FOOTER_FACE, 700, 27, 0, writingOf(date));
    const shown = cutToWidth(ctx, date, end - x);
    ctx.fillText(shown, x, FOOT_BASE);
    x += widthOf(ctx, shown) + 22;
  }
  setType(ctx, FOOTER_FACE, 400, 27);
  const rest = domain ? end - x - (date ? 24 : 0) : 0;
  if (rest > widthOf(ctx, "…")) {
    if (date) {
      ctx.fillRect(x, FOOT_BASE - 20, 2, 22);
      x += 24;
    }
    ctx.fillText(cutToWidth(ctx, domain, rest), x, FOOT_BASE);
  }
  ctx.restore();
  drawIcon(ctx, ICON_LEFT, FOOT_BASE - 13 - ICON / 2, footer.icon, footer.background);
}
