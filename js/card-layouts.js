// The Layouts: one drawing function each. A Layout places the logo, its rules or color, and the headline; the
// renderer draws the background before it and the footer after it. Layouts see only the Theme, never which
// Outlet they draw.
import { W, H, MARGIN, WIDTH, HEADLINE_BOTTOM, fitHeadline, drawHeadline } from "./card-rules.js";
import { outletMark } from "./outlet-mark.js";

/** The left edge of something `width` wide, placed by the Theme's `align`. */
const leftOf = (theme, width) =>
  theme.align === "center" ? (W - width) / 2 : theme.align === "right" ? W - MARGIN - width : MARGIN;

/** Fits the headline between `top` and `bottom` and draws it there: `bias` 0 is at the top, 1 at the bottom. */
function headline(ctx, article, theme, { top, bottom, bias, maxWidth }) {
  const fit = fitHeadline(ctx, theme, article.headline, { maxWidth, maxHeight: bottom - top });
  drawHeadline(ctx, theme, fit, top + (bottom - top - fit.height) * bias);
}

/** Nameplate: a large logo over a rule. */
async function nameplate(ctx, article, theme, logo) {
  const mark = await outletMark(ctx, article, theme, logo,
    { color: theme.text, surface: theme.background, maxWidth: 700, maxHeight: 98, area: 34000, cap: [51.6, 34] });
  const x = leftOf(theme, mark.width);
  mark.draw(ctx, x, Math.min(81 - mark.height / 2, 130 - mark.height - mark.drop)); // descenders clear the rule

  const rule = (color, top, height, left = MARGIN, width = WIDTH) => {
    ctx.fillStyle = color;
    ctx.fillRect(left, top, width, height);
  };
  if (theme.detail === "full-rule") rule(theme.accent, 143, 8);
  else if (theme.detail === "double-rule") {
    rule(theme.accent, 142, 7);
    rule(theme.accent, 154, 2);
  } else {
    rule(theme.paleRule, 147, 2);
    rule(theme.accent, 140, 9, x, mark.width);
  }

  headline(ctx, article, theme, { top: 186, bottom: 508, bias: 0.42 });
}

/** Open: a small logo on a quiet page, and a line above the footer. */
async function open(ctx, article, theme, logo) {
  const mark = await outletMark(ctx, article, theme, logo,
    { color: theme.text, surface: theme.background, maxWidth: 480, maxHeight: 108, area: 14000, cap: [40, 30] });
  // level with the accent block, unless a tall logo needs more room above
  mark.draw(ctx, leftOf(theme, mark.width), Math.max(77, 30 + mark.height / 2) - mark.height / 2);
  if (theme.detail === "accent-block") {
    // opposite the logo; a centered one has no opposite side, so the block takes the left
    ctx.fillStyle = theme.accent;
    ctx.fillRect(theme.align === "left" ? W - MARGIN - 56 : MARGIN, 66, 56, 22);
  }
  ctx.fillStyle = theme.footRule;
  ctx.fillRect(MARGIN, 518, WIDTH, 1.5); // clears the LinkCard icon by about 24px

  headline(ctx, article, theme, { top: 168, bottom: 498, bias: 0.45, maxWidth: 1010 });
}

const BAR = 164; // the height of the Bar, a dark edge included

/** Bar: the logo in a solid bar of the accent color across the top. */
async function bar(ctx, article, theme, logo) {
  const solid = theme.detail === "dark-edge" ? BAR - 10 : BAR;
  ctx.fillStyle = theme.accent;
  ctx.fillRect(0, 0, W, solid);
  if (theme.detail === "dark-edge") {
    ctx.fillStyle = theme.darkEdge;
    ctx.fillRect(0, solid, W, BAR - solid);
  }
  const mark = await outletMark(ctx, article, theme, logo, {
    color: theme.onAccent, surface: theme.accent, maxWidth: 640, maxHeight: 112, area: 38000, cap: [56, 40],
    wide: theme.align === "center" ? 1.58 : 1, // a wide logo alone in the middle has room to be larger
  });
  mark.draw(ctx, leftOf(theme, mark.width), solid / 2 + 2 - mark.height / 2);

  const lines = theme.detail === "fine-lines";
  if (lines) {
    ctx.fillStyle = theme.barRule;
    for (let i = 0; i < 4; i++) ctx.fillRect(MARGIN, BAR + 12 + i * 6, WIDTH, 1.5);
  }
  headline(ctx, article, theme, { top: lines ? 220 : 212, bottom: HEADLINE_BOTTOM, bias: 0.36 });
}

const EDGE = 24; // the width of the Frame's border

/** Frame: a border of the accent color, with the logo inside it, or on a tab that widens it. */
async function frame(ctx, article, theme, logo) {
  ctx.fillStyle = theme.accent;
  ctx.fillRect(0, 0, W, EDGE);
  ctx.fillRect(0, H - EDGE, W, EDGE);
  ctx.fillRect(0, 0, EDGE, H);
  ctx.fillRect(W - EDGE, 0, EDGE, H);

  if (theme.detail === "logo-inside") {
    // the low maxHeight keeps a compact logo clear of the headline
    const mark = await outletMark(ctx, article, theme, logo,
      { color: theme.text, surface: theme.background, maxWidth: 640, maxHeight: 64, area: 32500, cap: [46, 34] });
    const y = 92 - mark.height / 2;
    mark.draw(ctx, leftOf(theme, mark.width), y);
    if (theme.align === "center") {
      ctx.fillStyle = theme.accent;
      ctx.fillRect((W - 96) / 2, Math.max(144, Math.round(y + mark.height + mark.drop + 14)), 96, 5);
    }
    headline(ctx, article, theme, { top: 186, bottom: 512, bias: 0.4, maxWidth: 1000 });
    return;
  }

  const mark = await outletMark(ctx, article, theme, logo,
    { color: theme.onAccent, surface: theme.accent, maxWidth: 520, maxHeight: 80, area: 17000, cap: [36, 28] });
  const x = leftOf(theme, mark.width);
  let bottom = EDGE; // of the header
  if (mark.width) {
    bottom += mark.height + mark.drop + 30;
    // the tab runs into the border on the side it is at
    const from = theme.align === "left" ? EDGE : x - 28;
    const to = theme.align === "right" ? W - EDGE : x + mark.width + 28;
    ctx.fillStyle = theme.accent;
    ctx.fillRect(from, EDGE, to - from, bottom - EDGE);
    mark.draw(ctx, x, EDGE + 4);
  }
  headline(ctx, article, theme, { top: Math.max(164, bottom + 40), bottom: HEADLINE_BOTTOM, bias: 0.5 });
}

/** Printed: a small logo with a fine rule, set with its headline as one group in white space. */
async function printed(ctx, article, theme, logo) {
  const mark = await outletMark(ctx, article, theme, logo,
    { color: theme.text, surface: theme.background, maxWidth: 560, maxHeight: 100, area: 22900, cap: [46, 34] });
  const top = 56, gap = 56;
  const header = mark.height + mark.drop + gap;
  const fit = fitHeadline(ctx, theme, article.headline, { maxHeight: HEADLINE_BOTTOM - top - header, fewerLines: true });
  const y = top + (HEADLINE_BOTTOM - top - header - fit.height) * 0.46;

  const x = leftOf(theme, mark.width);
  mark.draw(ctx, x, y);
  ctx.fillStyle = theme.rule;
  const below = theme.detail === "line-below";
  const lineY = Math.round(below ? y + mark.height + mark.drop + 25 : y + mark.height / 2);
  const line = (from, to) => { if (to > from) ctx.fillRect(from, lineY, to - from, 1.5); };
  if (below || !mark.width) line(MARGIN, W - MARGIN); // under the mark, or with no mark: one unbroken line
  else {
    line(MARGIN, x - 30);
    line(x + mark.width + 30, W - MARGIN);
  }

  drawHeadline(ctx, theme, fit, y + header);
}

export const LAYOUTS = { nameplate, open, bar, frame, printed };
