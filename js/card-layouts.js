// The Layouts: one drawing function each. A Layout places the logo, its rules or color, and the headline; the
// renderer draws the background before it and the footer after it. Layouts see only the Theme, never which
// Outlet they draw.
import { W, MARGIN, HEADLINE_BOTTOM, fitHeadline, drawHeadline } from "./card-rules.js";
import { outletMark } from "./outlet-mark.js";

/** Printed: a small logo with a fine rule, set with its headline as one group in white space. */
async function printed(ctx, article, theme, logo) {
  const mark = await outletMark(ctx, article, theme, logo, {
    color: theme.text, surface: theme.background, maxWidth: 560, cap: [46, 34],
  });
  const top = 56, gap = 56;
  const header = mark.height + mark.drop + gap;
  const fit = fitHeadline(ctx, theme, article.headline, { maxHeight: HEADLINE_BOTTOM - top - header, fewerLines: true });
  const y = top + (HEADLINE_BOTTOM - top - header - fit.height) * 0.46;

  const x = theme.align === "center" ? (W - mark.width) / 2 : theme.align === "right" ? W - MARGIN - mark.width : MARGIN;
  mark.draw(ctx, x, y);
  ctx.fillStyle = theme.rule;
  const middle = Math.round(y + mark.height / 2);
  const line = (from, to) => { if (to > from) ctx.fillRect(from, middle, to - from, 1.5); };
  if (!mark.width) line(MARGIN, W - MARGIN); // no name: one unbroken line
  else {
    line(MARGIN, x - 30);
    line(x + mark.width + 30, W - MARGIN);
  }

  drawHeadline(ctx, theme, fit, y + header);
}

export const LAYOUTS = { printed };
