// Message builder: the text posted alongside the Card. The only module that knows each Format's conventions.

/** Backslash-escapes what would be read as formatting, inline or at the start of a line, and an `&` that starts an HTML entity. */
const escapeMarkdown = (text) => text
  .replace(/[\\*_~`|[\]<]/g, "\\$&")
  .replace(/^([#>+-])/, "\\$1")
  .replace(/^(\d+)([.)])/, "$1\\$2")
  .replace(/&(?=#?\w+;)/g, "\\&");
/** Reddit also reads `^` as superscript. */
const escapeReddit = (text) => escapeMarkdown(text).replace(/\^/g, "\\^");
const asWritten = (text) => text;
const HTML_ENTITIES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const escapeHtml = (text) => text.replace(/[&<>"']/g, (c) => HTML_ENTITIES[c]);
/** Only a web address is made clickable: the link can come from a `#snapshot=` link, and `javascript:` would run. */
const anchor = (url) => (/^https?:/i.test(url) ? `<a href="${escapeHtml(url)}">${escapeHtml(url)}</a>` : escapeHtml(url));
/** The unmarked layout, shared by Social and the plain text of Email & docs. */
const PLAIN = { escape: asWritten, gap: "\n", headline: asWritten, meta: asWritten, link: asWritten };

/** X's published weights (twitter-text config v3): emoji and code points outside these ranges count as 2. */
const X_SINGLE = [[0, 4351], [8192, 8205], [8208, 8223], [8242, 8247]];
const X_EMOJI = /\p{Emoji_Presentation}|\p{Emoji}\uFE0F|\u20E3/u;
const graphemes = (text) => Array.from(new Intl.Segmenter().segment(text), (s) => s.segment);
const xWeight = (char) => (X_SINGLE.some(([from, to]) => char.codePointAt(0) >= from && char.codePointAt(0) <= to) ? 1 : 2);
const xLength = (text) => graphemes(text.normalize("NFC"))
  .reduce((sum, g) => sum + (X_EMOJI.test(g) ? 2 : [...g].reduce((n, char) => n + xWeight(char), 0)), 0);

/** A link as Bluesky's app shows it (`toShortUrl` in bluesky-social/social-app). */
function blueskyLink(url) {
  try {
    const { protocol, host, pathname, search, hash } = new URL(url);
    if (protocol !== "http:" && protocol !== "https:") return url;
    const path = (pathname === "/" ? "" : pathname) + search + hash;
    return host + (path.length > 15 ? `${path.slice(0, 13)}...` : path);
  } catch {
    return url;
  }
}

/** The sites with a length limit. `length` takes the text before the link and the link, and counts as that site does. */
const LIMITS = [
  { name: "X", limit: 280, length: (before, link) => xLength(before) + 23 },
  { name: "Bluesky", limit: 300, length: (before, link) => graphemes(before + blueskyLink(link)).length },
  { name: "Threads", limit: 500, length: (before, link) => [...before, ...link].length },
];

/**
 * Every Format, in menu order. `headline`, `meta`, and `link` mark up the three parts, `gap` goes between them,
 * and `escape` applies to headline and meta line only (links are never escaped). A Format with `wrapOption` leaves
 * wrapping the link to the user; the others show their `hint` instead. A Format with `html` is also copied as HTML:
 * `headline` and `meta` mark up already-escaped text and `join` assembles the parts, link last. With `formatted`, the
 * Message box shows that HTML. With `limits`, the builder reports the sites the text is too long for.
 */
export const FORMATS = [
  {
    id: "discord", name: "Discord", wrapOption: true, escape: escapeMarkdown, gap: "\n",
    headline: (s) => `**${s}**`, meta: (s) => `-# ${s}`,
    link: (url, suppressEmbed) => (suppressEmbed ? `<${url}>` : url),
  },
  {
    id: "reddit", name: "Reddit", hint: "For Reddit, in either editor.", escape: escapeReddit, gap: "\n\n",
    headline: (s) => `**${s}**`, meta: (s) => `^(${s.replace(/[()]/g, "\\$&")})`, link: asWritten,
    html: {
      headline: (s) => `<strong>${s}</strong>`, meta: (s) => `<sup>${s}</sup>`,
      join: (parts) => parts.map((p) => `<p>${p}</p>`).join(""),
    },
  },
  {
    id: "whatsapp", name: "WhatsApp", hint: "For WhatsApp.", escape: asWritten, gap: "\n",
    headline: (s) => `*${s}*`, meta: asWritten, link: asWritten,
  },
  { id: "social", name: "Social", hint: "For X, Bluesky, Threads, Facebook, LinkedIn, and Signal.", limits: LIMITS, ...PLAIN },
  {
    id: "email", name: "Email & docs", hint: "For Telegram, Substack, Beehiiv, email, and documents.", formatted: true, ...PLAIN,
    html: {
      headline: (s) => `<strong>${s}</strong>`, meta: asWritten,
      join: (parts) => `<p>${parts.join("<br>")}</p>`,
    },
  },
  {
    id: "forums", name: "Forums", hint: "For Discourse, phpBB, MyBB, vBulletin, and XenForo.", escape: asWritten, gap: "\n",
    headline: (s) => `[b]${s}[/b]`, meta: asWritten, link: (url) => `[url]${url}[/url]`,
  },
  {
    id: "markdown", name: "Markdown", hint: "For GitHub, Lemmy, Ghost, and anywhere else that reads Markdown.", escape: escapeMarkdown, gap: "\n\n",
    headline: (s) => `**${s}**`, meta: asWritten, link: (url) => `<${url}>`,
  },
];

/** The Format with this identifier, or Discord. */
export const formatFor = (id) => FORMATS.find((f) => f.id === id) || FORMATS[0];

/**
 * Headline, meta line (Outlet and date), and link in one Format; an empty part is left out with its markup and line.
 * Returns the plain `text`, plus `html` for the Formats that have it and, for Social, `tooLong`: the `name` and
 * `limit` of each site whose limit the text exceeds. The text is never trimmed.
 */
export function buildMessage({ headline, outlet, date, link }, formatId, suppressEmbed = true) {
  const format = formatFor(formatId);
  const title = headline.trim();
  const meta = [outlet, date].map((s) => s.trim()).filter(Boolean).join(" · ");
  const parts = [
    title && format.headline(format.escape(title)),
    meta && format.meta(format.escape(meta)),
    format.link(link, suppressEmbed),
  ];
  const text = parts.filter(Boolean).join(format.gap);
  const { html, limits } = format;
  if (limits) {
    const before = text.slice(0, text.length - link.length); // the link is last, and written as it is
    return { text, tooLong: limits.filter((site) => site.length(before, link) > site.limit).map(({ name, limit }) => ({ name, limit })) };
  }
  if (!html) return { text };
  const htmlParts = [title && html.headline(escapeHtml(title)), meta && html.meta(escapeHtml(meta)), anchor(link)];
  return { text, html: html.join(htmlParts.filter(Boolean)) };
}
