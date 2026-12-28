// Message builder: the text posted alongside the Card. The only module that knows each Format's conventions.

/** Backslash-escapes what would be read as formatting, inline or at the start of a line. */
const escapeMarkdown = (text) => text
  .replace(/[\\*_~`|[\]<]/g, "\\$&")
  .replace(/^([#>+-])/, "\\$1")
  .replace(/^(\d+)([.)])/, "$1\\$2");
const asWritten = (text) => text;

/**
 * Every Format, in menu order. `headline`, `meta`, and `link` mark up the three parts, `gap` goes between them,
 * and `escape` applies to headline and Meta only (links are never escaped). A Format with `wrapOption` leaves
 * wrapping the link to the user; the others show their `hint` instead.
 */
export const FORMATS = [
  {
    id: "discord", name: "Discord", wrapOption: true, escape: escapeMarkdown, gap: "\n",
    headline: (s) => `**${s}**`, meta: (s) => `-# ${s}`,
    link: (url, suppressEmbed) => (suppressEmbed ? `<${url}>` : url),
  },
  {
    id: "whatsapp", name: "WhatsApp", hint: "For WhatsApp.", escape: asWritten, gap: "\n",
    headline: (s) => `*${s}*`, meta: asWritten, link: asWritten,
  },
  {
    id: "social", name: "Social", hint: "For X, Bluesky, Threads, Facebook, LinkedIn, Signal, and Telegram.", escape: asWritten, gap: "\n",
    headline: asWritten, meta: asWritten, link: asWritten,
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

/** Headline, Meta (Outlet and date), and link in one Format; an empty part is left out with its markup and line. */
export function buildMessage({ headline, outlet, date, link }, formatId, suppressEmbed = true) {
  const format = formatFor(formatId);
  const title = headline.trim();
  const meta = [outlet, date].map((s) => s.trim()).filter(Boolean).join(" · ");
  const parts = [
    title && format.headline(format.escape(title)),
    meta && format.meta(format.escape(meta)),
    format.link(link, suppressEmbed),
  ];
  return { text: parts.filter(Boolean).join(format.gap) };
}
