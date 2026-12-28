// Message builder: the text posted alongside the Card. The only module that knows each Format's conventions.

/** Backslash-escapes what would be read as formatting, inline or at the start of a line. */
const escapeMarkdown = (text) => text
  .replace(/[\\*_~`|[\]<]/g, "\\$&")
  .replace(/^([#>+-])/, "\\$1")
  .replace(/^(\d+)([.)])/, "$1\\$2");
/** Reddit also reads `^` as superscript. */
const escapeReddit = (text) => escapeMarkdown(text).replace(/\^/g, "\\^");
const asWritten = (text) => text;
const HTML_ENTITIES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const escapeHtml = (text) => text.replace(/[&<>"']/g, (c) => HTML_ENTITIES[c]);
/** Only a web address is made clickable: the link can come from a `#snapshot=` link, and `javascript:` would run. */
const anchor = (url) => (/^https?:/i.test(url) ? `<a href="${escapeHtml(url)}">${escapeHtml(url)}</a>` : escapeHtml(url));
/** The unmarked layout, shared by Social and the plain text of Email & docs. */
const PLAIN = { escape: asWritten, gap: "\n", headline: asWritten, meta: asWritten, link: asWritten };

/**
 * Every Format, in menu order. `headline`, `meta`, and `link` mark up the three parts, `gap` goes between them,
 * and `escape` applies to headline and Meta only (links are never escaped). A Format with `wrapOption` leaves
 * wrapping the link to the user; the others show their `hint` instead. A Format with `html` is also copied as HTML:
 * `headline` and `meta` mark up already-escaped text and `join` assembles the parts, link last. With `preview`, the
 * Message box shows that HTML.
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
  { id: "social", name: "Social", hint: "For X, Bluesky, Threads, Facebook, LinkedIn, Signal, and Telegram.", ...PLAIN },
  {
    id: "email", name: "Email & docs", hint: "For Substack, Beehiiv, email, and documents.", preview: true, ...PLAIN,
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
 * Headline, Meta (Outlet and date), and link in one Format; an empty part is left out with its markup and line.
 * Returns the plain `text`, plus `html` for the Formats that have it.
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
  const { html } = format;
  if (!html) return { text };
  const htmlParts = [title && html.headline(escapeHtml(title)), meta && html.meta(escapeHtml(meta)), anchor(link)];
  return { text, html: html.join(htmlParts.filter(Boolean)) };
}
