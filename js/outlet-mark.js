// The mark at the head of a Card that says which Outlet it is, sized for the room a Layout gives it.
import { setType, widthOf, cutToWidth } from "./card-rules.js";
import { logoMark } from "./logo-mark.js";
import { loadSiteIcon } from "./site-icon.js";

const TRACKING = -0.04;
const ICON_GAP = 0.32; // between the site icon and the name, per px of cap height

/**
 * The logo, sized by `room` (see logoMark), or, without one that loads, the Outlet name set in type at a capital
 * height of `cap[0]`. A long name shrinks to `cap[1]`, then wraps to two lines; if that is still too much, only
 * the end of the second line is cut. Returns
 * { width, height, drop, draw(ctx, x, y) }, where (x, y) is its left edge at cap height, `height` ends at the
 * last baseline, and descenders hang `drop` below that. `surface` is the color behind the mark. With the site
 * icon on and no logo configured, the icon sits beside the first line.
 */
export async function outletMark(ctx, article, theme, logo, { color, surface, maxWidth, cap: [most, least], ...room }) {
  const mark = await logoMark(logo, { ...room, maxWidth, large: theme.logoSize === "large" });
  if (mark) return mark;
  const name = (article.outlet || "").trim().replace(/\s+/g, " ");
  if (!name) return { width: 0, height: 0, drop: 0, draw() {} };
  const icon = theme.siteIcon && !logo ? await loadSiteIcon(article.icon, surface) : null; // a logo always wins
  const iconAt = (cap) => {
    const sized = icon?.at(cap);
    return { sized, lead: sized ? sized.width + Math.round(cap * ICON_GAP) : 0 }; // lead: the room it takes
  };

  const { type } = theme;
  const set = (size) => setType(ctx, type, type.weights.black, size, TRACKING);
  ctx.save();
  set(100);
  const capRatio = ctx.measureText("H").actualBoundingBoxAscent / 100;
  const widest = (lines) => Math.max(...lines.map((l) => widthOf(ctx, l))) / (100 * capRatio); // per px of cap height

  const iconRoom = iconAt(least).lead / least; // per px of cap height, like widest()
  const need = (lines) => widest(lines) + iconRoom;

  let lines = [name];
  let cap = Math.min(most, Math.max(least, maxWidth / need(lines)));
  if (need(lines) * cap > maxWidth + 1) {
    const words = name.split(" ");
    for (let i = 1; i < words.length; i++) {
      const two = [words.slice(0, i).join(" "), words.slice(i).join(" ")];
      if (lines.length < 2 || widest(two) < widest(lines)) lines = two;
    }
    cap = Math.min(least, maxWidth / need(lines));
  }
  cap = Math.max(cap, least * 0.6); // beyond this, a line is cut instead of shrunk further

  const size = cap / capRatio;
  set(size);
  const { sized, lead } = iconAt(cap);
  // 2px of slack: rounding the icon and the type can put a name that was sized to fit a hair over
  const fits = maxWidth - lead + 2;
  if (lines.length > 1 && lines.some((l) => widthOf(ctx, l) > fits)) {
    // too long for two even lines: fill the first with whole words, so that only the end of the name is cut
    const words = name.split(" ");
    let taken = 1;
    while (taken < words.length - 1 && widthOf(ctx, words.slice(0, taken + 1).join(" ")) <= fits) taken++;
    lines = [words.slice(0, taken).join(" "), words.slice(taken).join(" ")];
  }
  lines = lines.map((l) => cutToWidth(ctx, l, fits));
  const widths = lines.map((l) => widthOf(ctx, l));
  const rows = widths.map((w, i) => (i ? w : lead + w)); // the icon is part of the first row
  // left-aligned, later lines start under the first line's text, not under the icon
  const width = theme.align === "left" ? lead + Math.max(...widths) : Math.max(...rows);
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
        let indent = lead;
        if (theme.align === "center") indent = (width - rows[i]) / 2 + (i ? 0 : lead);
        else if (theme.align === "right") indent = width - widths[i];
        ctx.fillText(line, x + indent, y + cap + i * step);
        if (!i && sized) sized.draw(ctx, x + indent - lead, y + (cap - sized.height) / 2);
      });
      ctx.restore();
    },
  };
}
