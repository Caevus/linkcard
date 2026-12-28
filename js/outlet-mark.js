// The mark at the head of a Card that says which Outlet it is, sized for the room a Layout gives it.
import { setType, widthOf, cutToWidth } from "./card-rules.js";
import { logoMark } from "./logo-mark.js";
import { faceFor, loadFaces } from "./fonts.js";
import { writingOf } from "./writing.js";
import { unitsOf, join } from "./line-breaker.js";
import { loadSiteIcon } from "./site-icon.js";

const TRACKING = -0.04;
const ICON_GAP = 0.32; // between the site icon and the name, per px of cap height

/**
 * The logo, sized by `room` (see logoMark), or, without one that loads, the Outlet name set in type at a capital
 * height of `cap[0]`. A long name shrinks to `cap[1]`, then wraps to two lines; if that is still too much, only
 * the end of the name is cut: of the second line, or of the first where its first word alone is too wide. Returns
 * { width, height, drop, draw(ctx, x, y) }, where (x, y) is its left edge at cap height, `height` ends at the
 * last baseline, and descenders hang `drop` below that. `surface` is the color behind the mark. With the site
 * icon on and no logo configured, the icon sits beside the first line: before it, so on the right of a name that
 * reads right to left. For a name with tall letters, `height` and `drop` take them in, and `needsRoom` is set, so
 * that the Layout makes room as for a large logo.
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

  await loadFaces([[theme.type, name]]); // at once, unless a configured logo failed to load
  const type = faceFor(theme.type, name);
  const writing = writingOf(name);
  const set = (size) => setType(ctx, type, type.weights.black, size, TRACKING, writing);
  ctx.save();
  set(100);
  const capRatio = ctx.measureText("H").actualBoundingBoxAscent / 100;
  const widest = (lines) => Math.max(...lines.map((l) => widthOf(ctx, l))) / (100 * capRatio); // per px of cap height

  const iconRoom = iconAt(least).lead / least; // per px of cap height, like widest()
  const need = (lines) => widest(lines) + iconRoom;

  let lines = [name];
  let cap = Math.min(most, Math.max(least, maxWidth / need(lines)));
  if (need(lines) * cap > maxWidth + 1) {
    const words = unitsOf(name);
    for (let i = 1; i < words.length; i++) {
      const two = [join(words.slice(0, i)), join(words.slice(i))];
      if (lines.length < 2 || widest(two) < widest(lines)) lines = two;
    }
    cap = Math.min(least, maxWidth / need(lines));
  }
  const floor = least * 0.6; // beyond this, a line is cut instead of shrunk further
  cap = Math.max(cap, floor);

  let size, sized, lead, fits;
  const setCap = () => {
    size = cap / capRatio;
    set(size);
    ({ sized, lead } = iconAt(cap));
    // 2px of slack: rounding the icon and the type can put a name that was sized to fit a hair over
    fits = maxWidth - lead + 2;
  };
  const over = () => lines.some((l) => widthOf(ctx, l) > fits);
  // some browsers' widths don't scale exactly with the size, so a name sized from 100px is measured again
  for (setCap(); cap > floor && over(); setCap()) cap = Math.max(floor, cap * 0.995);

  if (lines.length > 1 && over()) {
    // too long for two even lines: fill the first with whole words, so that only the end of the name is cut
    const words = unitsOf(name);
    let taken = 1;
    while (taken < words.length - 1 && widthOf(ctx, join(words.slice(0, taken + 1))) <= fits) taken++;
    // a first word too wide for a line is where the name ends
    lines = widthOf(ctx, words[0].text) > fits ? [name] : [join(words.slice(0, taken)), join(words.slice(taken))];
  }
  lines = lines.map((l) => cutToWidth(ctx, l, fits));
  const widths = lines.map((l) => widthOf(ctx, l));
  const rows = widths.map((w, i) => (i ? w : lead + w)); // the icon is part of the first row
  // left-aligned, later lines start under the first line's text, not under the icon
  const width = theme.align === "left" ? lead + Math.max(...widths) : Math.max(...rows);
  let step = Math.round(cap * 1.36);
  const below = ctx.measureText(lines.at(-1)).actualBoundingBoxDescent;
  let rise = 0; // how far tall letters stand above the capitals
  if (writing.tall) {
    const ink = lines.map((l) => ctx.measureText(l));
    const up = Math.max(...ink.map((m) => m.actualBoundingBoxAscent));
    const down = Math.max(...ink.map((m) => m.actualBoundingBoxDescent));
    rise = Math.max(0, up - cap);
    step = Math.max(step, Math.ceil(up + down + cap * 0.1));
  }
  ctx.restore();

  return {
    width,
    height: rise + cap + (lines.length - 1) * step,
    drop: below > cap * 0.08 ? below : 0, // round letters overshoot the baseline slightly; that is no descender
    needsRoom: writing.tall,
    draw(ctx, x, y) {
      ctx.save();
      set(size);
      ctx.fillStyle = color;
      lines.forEach((line, i) => {
        // later lines follow the alignment of the whole mark
        let indent = lead;
        if (theme.align === "center") indent = (width - rows[i]) / 2 + (i ? 0 : lead);
        else if (theme.align === "right") indent = width - widths[i];
        let iconAtX = indent - lead;
        if (writing.rtl) {
          // the icon leads from the right, and every line ends where the first one's text does
          indent = theme.align === "center" ? (width - rows[i]) / 2 : width - lead - widths[i];
          iconAtX = indent + widths[i] + lead - (sized?.width ?? 0);
        }
        ctx.fillText(line, x + indent, y + rise + cap + i * step);
        if (!i && sized) sized.draw(ctx, x + iconAtX, y + rise + (cap - sized.height) / 2);
      });
      ctx.restore();
    },
  };
}
