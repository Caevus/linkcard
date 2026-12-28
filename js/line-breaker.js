// Line breaking for headlines: the largest size that fits, lines of even length, and a clean cut when even the
// smallest size is too large. Text is measured only through the `measure` function it is given.

// Chinese and Japanese are written without spaces: a line may break between any two of their characters or
// punctuation marks, though not after an opening mark, nor before a closing one or a small kana.
const CJK = "\\p{Script=Han}\\p{Script=Hiragana}\\p{Script=Katakana}ー";
const OPENING = "「『（【〈《〔［｛";
const CLOSING = "、。，．：；！？）」』】〉》〕］｝・…‥々ゝゞーぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮ";
const PIECES = new RegExp(`[${CJK}${OPENING}${CLOSING.replace("…‥", "")}]\\p{M}*|(?:(?![${CJK}${OPENING}、。，．：；！？）」』】〉》〕］｝・])\\S)+`, "gu");
const ENDS_OPEN = new RegExp(`[${OPENING}“‘(\\[]$`, "u");
const STARTS_CLOSED = new RegExp(`^[${CLOSING}”’,.!?:;)\\]]`, "u");

const segmenter = new Intl.Segmenter();

/** The text as the characters a reader sees, each one whole: an emoji, a flag, a letter with its accents. */
export const graphemesOf = (text) => Array.from(segmenter.segment(text), (s) => s.segment);

/**
 * The largest count up to `length` that `fits`, given that every smaller one does; 0 if none. Small counts are
 * tried first, so that a very long text is never measured again and again.
 */
export function mostThatFit(length, fits) {
  let low = 0, high = 1;
  while (high <= length && fits(high)) [low, high] = [high, high * 2];
  high = Math.min(high, length + 1);
  while (high - low > 1) {
    const mid = (low + high) >> 1;
    if (fits(mid)) low = mid;
    else high = mid;
  }
  return low;
}

/** A word as the parts a line may break between. */
function partsOf(word) {
  const parts = [];
  for (const piece of word.match(PIECES)) {
    if (parts.length && (ENDS_OPEN.test(parts.at(-1)) || STARTS_CLOSED.test(piece))) parts[parts.length - 1] += piece;
    else parts.push(piece);
  }
  return parts;
}

/** What is dropped before the "…" of a cut headline. */
const TRAILING = /[\s,;:.!?—–、。，．：；！？・「『（【〈《〔［｛،؛؟۔־׃-]+$/;

/** Words that look left behind at the end of a line. */
const WEAK = /^(a|an|the|to|of|in|on|at|and|or|for|with|by|from|as|its|his|her|their|is|are|be|that|who)$/i;

/** The text as the pieces a line may break between: { text, space: whether a space comes before it }. */
export function unitsOf(text) {
  return text.split(/\s+/).filter(Boolean).flatMap((word) =>
    partsOf(word).map((part, i) => ({ text: part, space: i === 0 })));
}

export const join = (units) => units.map((u, i) => (i && u.space ? ` ${u.text}` : u.text)).join("");

/**
 * Fill each line as far as it goes. A unit wider than a whole line is broken by characters, and `broken`
 * says so.
 */
function fill(m, units, maxWidth) {
  const lines = [];
  let line = [], broken = false;
  for (let unit of units) {
    if (m.width(join([...line, unit])) <= maxWidth) { line.push(unit); continue; }
    if (line.length) lines.push(line);
    let chars = graphemesOf(unit.text), space = unit.space;
    const fitting = () => mostThatFit(chars.length, (n) => m.width(chars.slice(0, n).join("")) <= maxWidth);
    for (let n; (n = Math.max(1, fitting())) < chars.length; space = false) {
      lines.push([{ text: chars.slice(0, n).join(""), space }]);
      chars = chars.slice(n);
      broken = true;
    }
    line = [{ text: chars.join(""), space }];
  }
  if (line.length) lines.push(line);
  return { lines, broken };
}

/** The most even ways to set the units in `count` lines, each aiming at a slightly different line width. */
function partitions(m, units, maxWidth, count) {
  if (count < 1 || count > units.length) return [];
  const total = m.width(join(units));
  return [0.94, 1, 1.06].map((k) => {
    const target = Math.min(maxWidth, (total / count) * k);
    const memo = new Map();
    const best = (from, left) => {
      const key = from * 100 + left;
      if (memo.has(key)) return memo.get(key);
      let out = null;
      for (let to = from + 1; to <= units.length - (left - 1); to++) {
        if (left === 1 && to !== units.length) continue;
        const line = join(units.slice(from, to));
        const width = m.width(line);
        if (width > maxWidth) break;
        const rest = left === 1 ? { cost: 0, lines: [] } : best(to, left - 1);
        if (!rest) continue;
        const weak = left > 1 && WEAK.test(units[to - 1].text) ? 0.012 : 0;
        const cost = ((width - target) / maxWidth) ** 2 + weak + rest.cost;
        if (!out || cost < out.cost) out = { cost, lines: [line, ...rest.lines] };
      }
      memo.set(key, out);
      return out;
    };
    return best(0, count)?.lines;
  }).filter(Boolean);
}

/** How badly shaped a set of lines is; lower is better. */
function badness(m, lines, maxWidth, centered) {
  if (lines.length < 2) return 0;
  const widths = lines.map((l) => m.width(l));
  const max = Math.max(...widths), mean = widths.reduce((a, b) => a + b, 0) / widths.length;
  const spread = widths.reduce((a, w) => a + ((w - mean) / max) ** 2, 0) / widths.length
    + 0.35 * ((max - Math.min(...widths)) / max) ** 2;
  let cost = spread * (centered ? 1.7 : 1.2);
  cost += Math.max(0, 0.8 - max / maxWidth) * 0.3; // a skinny column wastes the Card
  cost += lines.slice(0, -1).filter((l) => WEAK.test(l.split(" ").at(-1))).length * 0.022;
  const last = lines.at(-1);
  if (!last.includes(" ") && widths.at(-1) < max * 0.7) cost += 0.09; // a single short word left over
  return cost;
}

/**
 * Size and break `text`.
 * @param {string} text
 * @param {object} options
 * @param {(size:number) => {width:(s:string)=>number, cap:number, descent:number, lineHeight:number}} options.measure
 *   the type at one size. Only the latest one returned is used.
 * @param {number} options.maxWidth
 * @param {number} options.maxHeight
 * @param {number} options.maxSize the size to start from
 * @param {number} options.minSize the size below which the text is cut instead
 * @param {boolean} options.centered uneven lines show more when centered
 * @param {boolean} options.fewerLines prefer fewer, wider lines to larger type
 * @returns {{size:number, lines:string[], cap:number, lineHeight:number, height:number}}
 */
export function breakLines(text, { measure, maxWidth, maxHeight, maxSize, minSize, centered, fewerLines }) {
  const units = unitsOf(text);
  const heightOf = (m, count) => (count ? m.cap + (count - 1) * m.lineHeight + m.descent : 0);
  const result = (m, size, lines) =>
    ({ size, lines, cap: m.cap, lineHeight: m.lineHeight, height: heightOf(m, lines.length) });

  // the largest size at which the text fits, with no word broken
  let size = maxSize, m, filled;
  for (;;) {
    m = measure(size);
    filled = fill(m, units, maxWidth);
    if ((!filled.broken && heightOf(m, filled.lines.length) <= maxHeight) || size <= minSize) break;
    size = Math.max(minSize, size - 2);
  }

  if (heightOf(m, filled.lines.length) > maxHeight) return cut(m, size, filled);
  if (filled.broken || filled.lines.length < 2) return result(m, size, filled.lines.map(join));

  // trade up to 15% of the size, or one more line, for a clearly better shape
  const floor = Math.max(minSize, Math.ceil(size * 0.85));
  const candidates = [];
  for (let trial = size; trial >= floor; trial -= 2) {
    const t = measure(trial);
    const { lines, broken } = fill(t, units, maxWidth);
    if (broken) continue;
    const fewest = lines.length;
    for (const count of [fewest, fewest + 1]) {
      if (heightOf(t, count) > maxHeight) continue;
      for (const set of partitions(t, units, maxWidth, count)) {
        candidates.push({
          fit: result(t, trial, set), count, fewest,
          cost: badness(t, set, maxWidth, centered) + (1 - trial / size) * 0.3,
        });
      }
    }
  }
  if (!candidates.length) return result(measure(size), size, filled.lines.map(join));
  const least = Math.min(...candidates.map((c) => c.fewest));
  const score = (c) => c.cost + (fewerLines ? (c.count - least) * 0.1 : (c.count - c.fewest) * 0.035);
  return candidates.reduce((a, b) => (score(b) < score(a) ? b : a)).fit;

  /** At the smallest size: keep the lines that fit, end them at a word with "…", and even them out. */
  function cut(m, size, { lines, broken }) {
    const count = Math.max(1, Math.floor((maxHeight - m.cap - m.descent) / m.lineHeight) + 1);
    const kept = lines.slice(0, count);
    const last = [...kept[count - 1]];
    const ending = () => {
      const tail = last.at(-1);
      return [...last.slice(0, -1), { ...tail, text: `${tail.text.replace(TRAILING, "")}…` }];
    };
    while (last.length > 1 && (m.width(join(ending())) > maxWidth || WEAK.test(last.at(-1).text))) last.pop();
    // a single word as wide as the line gives up characters to make room
    const chars = graphemesOf(last[0].text);
    while (chars.length > 1 && m.width(join(ending())) > maxWidth) {
      chars.pop();
      last[0] = { ...last[0], text: chars.join("") };
    }
    kept[count - 1] = ending();
    let out = kept.map(join);
    if (!broken) {
      const words = kept.flat();
      for (const set of partitions(m, words, maxWidth, count)) {
        if (badness(m, set, maxWidth, centered) < badness(m, out, maxWidth, centered)) out = set;
      }
    }
    return result(m, size, out);
  }
}
