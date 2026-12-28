// The mark at the head of a Card that says which Outlet it is, sized for the room a Layout gives it.
import { setType, widthOf, cutToWidth } from "./card-rules.js";
import { logoMark } from "./logo-mark.js";

const TRACKING = -0.04;

/**
 * The logo, sized by `room` (see logoMark), or, without one that loads, the Outlet name set in type at a capital
 * height of `cap[0]`. A long name shrinks to `cap[1]`, then wraps to two lines. Returns { width, height, drop, draw(ctx, x, y) }, where (x, y) is its left edge at cap height,
 * `height` ends at the last baseline, and descenders hang `drop` below that.
 */
export async function outletMark(ctx, article, theme, logo, { color, maxWidth, cap: [most, least], ...room }) {
  const mark = await logoMark(logo, { ...room, maxWidth });
  if (mark) return mark;
  const name = (article.outlet || "").trim().replace(/\s+/g, " ");
  if (!name) return { width: 0, height: 0, drop: 0, draw() {} };

  const { type } = theme;
  const set = (size) => setType(ctx, type, type.weights.black, size, TRACKING);
  ctx.save();
  set(100);
  const capRatio = ctx.measureText("H").actualBoundingBoxAscent / 100;
  const widest = (lines) => Math.max(...lines.map((l) => widthOf(ctx, l))) / (100 * capRatio); // per px of cap height

  let lines = [name];
  let cap = Math.min(most, Math.max(least, maxWidth / widest(lines)));
  if (widest(lines) * cap > maxWidth + 1) {
    const words = name.split(" ");
    for (let i = 1; i < words.length; i++) {
      const two = [words.slice(0, i).join(" "), words.slice(i).join(" ")];
      if (lines.length < 2 || widest(two) < widest(lines)) lines = two;
    }
    cap = Math.min(least, maxWidth / widest(lines));
  }
  cap = Math.max(cap, least * 0.6); // beyond this, a line is cut instead of shrunk further

  const size = cap / capRatio;
  set(size);
  lines = lines.map((l) => cutToWidth(ctx, l, maxWidth));
  const widths = lines.map((l) => widthOf(ctx, l));
  const width = Math.max(...widths);
  const step = Math.round(cap * 1.36);
  const below = ctx.measureText(lines.at(-1)).actualBoundingBoxDescent;
  ctx.restore();

  return {
    width,
    height: cap + (lines.length - 1) * step,
    drop: below > cap * 0.08 ? below : 0, // round letters overshoot the baseline slightly; that is no descender
    draw(ctx, x, y) {
      ctx.save();
      set(size);
      ctx.fillStyle = color;
      lines.forEach((line, i) => {
        // later lines follow the alignment of the whole mark
        const indent = theme.align === "center" ? (width - widths[i]) / 2 : theme.align === "right" ? width - widths[i] : 0;
        ctx.fillText(line, x + indent, y + cap + i * step);
      });
      ctx.restore();
    },
  };
}
