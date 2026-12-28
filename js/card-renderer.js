// Card renderer: draws the 1200x630 Card onto a canvas from article details and a resolved Theme.
import { W, H, drawFooter } from "./card-rules.js";
import { LAYOUTS } from "./card-layouts.js";
import { FOOTER_FACE, loadFaces } from "./fonts.js";
import { writingOf } from "./writing.js";
import { drawOldCard } from "./old-card.js";

export { W, H };

/**
 * Draws the Card. Async because fonts and images load first.
 * @param {HTMLCanvasElement} canvas
 * @param {{headline:string, outlet:string, date:string, domain:string, icon?:string|null}} article
 * @param {ReturnType<import("./theme.js").resolveTheme>} theme
 * @param {string|null} [logo] configured logo: repo-relative path or image link
 */
export async function renderCard(canvas, article, theme, logo = null) {
  if (!theme.layout) return drawOldCard(canvas, article, theme, logo);
  // composed letters, as the stored fonts hold them: an accent typed apart from its letter is joined to it
  const [headline, outlet, date] = [article.headline, article.outlet, article.date].map((s) => (s ?? "").normalize());
  article = { ...article, headline, outlet, date };
  await loadFaces([
    [theme.type, headline],
    ...(logo ? [] : [[theme.type, outlet]]), // a logo that fails to load has its name loaded when that shows
    [FOOTER_FACE, `${date}${article.domain ?? ""}`],
  ]);
  canvas.width = W;
  canvas.height = H;
  // picks the letterforms of the device's fonts, where the context has no `lang` of its own
  const { lang } = writingOf(headline);
  if (lang) canvas.lang = lang;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = theme.background;
  ctx.fillRect(0, 0, W, H);
  const draw = LAYOUTS[theme.layout] ?? LAYOUTS.printed;
  await draw(ctx, article, theme, logo);
  drawFooter(ctx, article, theme);
}
