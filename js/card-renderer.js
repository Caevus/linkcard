// Card renderer: draws the 1200x630 Card onto a canvas from article details and a resolved Theme.
import { W, H, drawFooter } from "./card-rules.js";
import { LAYOUTS } from "./card-layouts.js";
import { FOOTER_FACE, loadFaces } from "./fonts.js";
import { loadLogo } from "./logo-mark.js";
import { writingOf } from "./writing.js";

/**
 * Draws the Card. Async because fonts and images load first.
 * @param {HTMLCanvasElement} canvas
 * @param {{headline:string, outlet:string, date:string, domain:string, icon?:string|null}} article
 * @param {ReturnType<import("./theme.js").resolveTheme>} theme
 * @param {string|null} [logo] configured logo: repo-relative path
 */
export async function renderCard(canvas, article, theme, logo = null) {
  // composed letters, as the stored fonts hold them: an accent typed apart from its letter is joined to it
  const [headline, outlet, date] = [article.headline, article.outlet, article.date].map((s) => (s ?? "").normalize());
  // capitals are only drawn: the caller's headline keeps its case. Done here, so that the fonts loaded and the
  // lines measured are those of the capitals
  const drawn = theme.headlineCase === "upper" ? headline.toUpperCase() : headline;
  article = { ...article, headline: drawn, outlet, date };
  // Everything is asked for at once, so that the waits run together. The name's font is waited for only if there
  // is no logo to show in its place.
  const name = loadFaces([[theme.type, outlet]]);
  await Promise.all([
    loadFaces([[theme.type, drawn], [FOOTER_FACE, `${date}${article.domain ?? ""}`]]),
    loadLogo(logo).then((image) => image || name),
  ]);
  canvas.width = W;
  canvas.height = H;
  // picks the letterforms of the device's fonts, where the context has no `lang` of its own
  const { lang } = writingOf(drawn);
  if (lang) canvas.lang = lang;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = theme.background;
  ctx.fillRect(0, 0, W, H);
  await LAYOUTS[theme.layout](ctx, article, theme, logo);
  drawFooter(ctx, article, theme);
}
