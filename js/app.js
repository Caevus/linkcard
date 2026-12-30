// Page UI: wires the link input and edit fields to the Outlet registry, Theme, Card renderer, and Message builder.
import { loadRegistry } from "./outlet-registry.js";
import { resolveTheme } from "./theme.js";
import { renderCard } from "./card-renderer.js";
import { onLate } from "./late.js";
import { buildMessage, formatFor, FORMATS } from "./message.js";
import { recallFormat, rememberFormat } from "./format-memory.js";
import { parseArticle, upgradeSnapshot, prettyDate } from "./parser.js";
import { snapshotFromHash, editsFromHash, encodeSnapshot, encodeEdits, FRAGMENT_KEY, EDITS_KEY } from "./fragment.js";
import { buildBookmarklet } from "./bookmarklet.js";
import { collectSnapshot } from "./collector.js";
import { recallEdits, rememberEdits } from "./edit-memory.js";

const $ = (id) => document.getElementById(id);
let registry = null;
let snapshot = null; // the Snapshot behind the current Card, if any
let article = null; // { headline, outlet, date, link, domain }
let readOutlet = ""; // the Outlet name read from the article, as the field would hold it
let lastSource = null; // read source of the last show(); Edit details opens only when it changes
let format = formatFor(recallFormat());
let message = null; // the Message in the box, as built by the last update()
let formattedHtml = ""; // what the formatted view holds

function showError(text) {
  $("error").textContent = text || "";
  $("error").hidden = !text;
}

function fillFields({ headline, outlet, date }) {
  $("headline").value = headline;
  $("outlet").value = outlet;
  $("date").value = date;
}

/** Called on typing in an edit field: remember right away, then re-render after a pause. */
function onField() {
  if (article) rememberEdits(article.link, { headline: $("headline").value, outlet: $("outlet").value, date: $("date").value });
  refreshOpenInTab();
  updateSoon();
}

const framed = window.top !== window;
if (framed) document.body.classList.add("framed");

/** When framed (extension popup), "Open in tab" carries the Snapshot and current edits: the popup and a tab keep separate storage. */
function refreshOpenInTab() {
  if (!framed || !snapshot) return;
  const own = location.href.split(/[?#]/)[0];
  const edits = { headline: $("headline").value, outlet: $("outlet").value, date: $("date").value };
  $("openInTab").href = `${own}#${FRAGMENT_KEY}${encodeSnapshot(snapshot)}&${EDITS_KEY}${encodeEdits(edits)}`;
  $("openInTab").hidden = false;
  $("openDot").hidden = false;
}

/** A typed date that starts with a digit (machine form) is shown via prettyDate when it parses; letter-leading dates stay as typed. */
function shownDate(typed) {
  return /^\d/.test(typed.trim()) ? prettyDate(typed) || typed : typed;
}

const andList = new Intl.ListFormat("en");

/** The row under the Message for a hint Format: the hint, or a warning naming the sites the Message is too long for. */
function showLengthWarning(tooLong = []) {
  const warning = tooLong.length
    ? `Too long for ${andList.format(tooLong.map((s) => `${s.name} (${s.limit})`))}. You may need to trim it.`
    : "";
  // unchanged text is left alone, so a screen reader doesn't announce it again on every edit
  if ($("warning").textContent !== warning) $("warning").textContent = warning;
  $("hint").hidden = !!format.wrapOption || !!warning;
}

/** What depends on the Format: which box shows the Message, and the row under it (wrap checkbox or hint). */
function showFormatLayout() {
  $("message").hidden = !!format.formatted;
  $("formatted").hidden = !format.formatted;
  $("wrapOption").hidden = !format.wrapOption;
  $("hint").textContent = format.hint || "";
  showLengthWarning(); // update() brings it back if the Message is too long
}

function pickFormat(id) {
  format = formatFor(id);
  rememberFormat(format.id);
  showFormatLayout();
  update();
}

// The Format menu is a radio group, so arrow keys and screen reader announcements come with it.
for (const { id, name } of FORMATS) {
  const radio = document.createElement("input");
  radio.type = "radio";
  radio.name = "format";
  radio.value = id;
  radio.checked = id === format.id;
  radio.addEventListener("change", () => pickFormat(id));
  const text = document.createElement("span");
  text.textContent = name;
  const item = document.createElement("label");
  item.className = "format-item";
  item.append(radio, text);
  $("formats").append(item);
}
showFormatLayout();

/** Standalone only: the Message box grows to fit all of its text, in every browser. Framed, the fixed 86px from the CSS applies. */
function fitMessage() {
  const box = $("message");
  if (framed || box.hidden) return; // the formatted view sizes itself
  const y = window.scrollY; // the collapse below can shorten the page and clamp the scroll position
  box.style.height = "0px"; // collapse first so scrollHeight measures the text, not the old height
  const cs = getComputedStyle(box);
  const border = parseFloat(cs.borderTopWidth) + parseFloat(cs.borderBottomWidth);
  box.style.height = `${box.scrollHeight + border}px`; // box-sizing is border-box
  window.scrollTo(window.scrollX, y);
}
window.addEventListener("resize", fitMessage); // wrapping changes with width

function showMessage(shown) {
  message = buildMessage(shown, format.id, $("suppress").checked);
  $("message").value = message.text;
  showLengthWarning(message.tooLong);
  const html = format.formatted ? message.html : "";
  if (html !== formattedHtml) { // left alone when unchanged, so that a redraw doesn't drop a selection in it
    formattedHtml = html;
    $("formatted").innerHTML = html; // buildMessage escapes everything from the article
    for (const a of $("formatted").querySelectorAll("a")) {
      a.target = "_blank"; // never navigate the popup's frame away from LinkCard
      a.rel = "noopener noreferrer";
    }
  }
  fitMessage();
}

let renderId = 0;
/** Renders offscreen and blits only if still the latest call (last call wins). Resolves to the canvas it drew, or null with no article. */
async function update() {
  clearTimeout(timer);
  if (!article) return null;
  article.headline = $("headline").value;
  article.outlet = $("outlet").value;
  article.date = $("date").value;
  refreshOpenInTab();
  const shown = { ...article, date: shownDate(article.date) };
  showMessage(shown);
  const typed = article.outlet === readOutlet ? "" : article.outlet; // only a typed name selects a Theme
  const spec = registry.specFor(typed, article.domain);
  const id = ++renderId;
  const off = document.createElement("canvas");
  await renderCard(off, shown, resolveTheme(spec), spec.logo);
  if (id === renderId) {
    const card = $("card");
    card.width = off.width;
    card.height = off.height;
    card.getContext("2d").drawImage(off, 0, 0);
  }
  return off;
}

onLate(update); // the preview must show what Copy image and Download would now draw

/** Hide the result so an old Card and Message can't be copied after an error. */
function clearResult() {
  article = null;
  snapshot = null;
  lastSource = null;
  renderId++;
  clearTimeout(timer);
  $("result").hidden = true;
  $("intro").hidden = false;
}

let timer;
const updateSoon = () => { clearTimeout(timer); timer = setTimeout(update, 250); };

function onLink() {
  const text = $("url").value.trim();
  if (text && $("source").value.trim()) { onSource(); return; } // pasted source present: re-run it with this address
  if (!text) { clearResult(); showError(""); return; }
  const a = parseArticle(text, registry);
  if (!a) { clearResult(); showError("That doesn't look like an http(s) link."); return; }
  showError("");
  show(a, "guessed");
}

const debug = new URLSearchParams(location.search).has("debug");

/** Status text and style per read source: "tab" (extension or bookmarklet Snapshot), "pasted" (page source), "guessed" (link only). */
const STATUS = {
  tab: { text: " (read from your tab)", cls: "status-read" },
  pasted: { text: " (read from pasted source)", cls: "status-read" },
  guessed: { text: ": guessed from the link, please check", cls: "status-guessed" },
};

function show(a, source, snap = null) {
  article = a;
  readOutlet = a.outlet.replace(/[\r\n]/g, ""); // a text field drops line breaks, which is not typing
  snapshot = snap;
  const showSnapshot = debug && snap;
  $("saveSnapshot").hidden = !showSnapshot;
  $("snapshotDot").hidden = !showSnapshot;
  fillFields(recallEdits(a.link) || a);
  const example = "November 9, 2026";
  $("date").placeholder = registry.typeFor(a.domain) === "info" ? `Revised ${example}` : example;
  const { text, cls } = STATUS[source];
  $("readStatus").textContent = text;
  $("readStatus").className = cls;
  if (source !== lastSource) $("edit").open = source === "guessed"; // a user who closed it keeps it closed while typing
  lastSource = source;
  $("result").hidden = false;
  $("intro").hidden = true;
  update();
}

let sourceId = 0;
async function onSource() {
  const html = $("source").value.trim();
  if (!html) return;
  const id = ++sourceId;
  const doc = new DOMParser().parseFromString(html, "text/html");
  const snap = await collectSnapshot(doc, $("url").value.trim(), { icon: false });
  if (id !== sourceId) return;
  const a = parseArticle(snap, registry);
  if (!a || !a.link) { clearResult(); showError("Could not find the article's address in that source. Paste the link above too."); return; }
  showError("");
  show(a, "pasted", snap);
}

// Original labels, read from the markup once so a flash never gets stored as the "original".
const LABELS = new Map([$("copyImage"), $("copyMessage")].map((b) => [b, b.textContent]));
const restTimers = new Map(); // button -> pending revert to its original label
const failedButtons = new Set(); // buttons showing a failure label until the next page button press

function setLabel(btn, text) {
  clearTimeout(restTimers.get(btn));
  restTimers.delete(btn);
  btn.textContent = text;
}

/** Success: "Copied" for 2 seconds, then the original label. */
function flashCopied(btn) {
  setLabel(btn, "Copied");
  restTimers.set(btn, setTimeout(() => setLabel(btn, LABELS.get(btn)), 2000));
}

/** Failure: the advice stays until a page button is pressed (see clearFailures). */
function flashFailure(btn, text) {
  setLabel(btn, text);
  failedButtons.add(btn);
}

/** Runs first in every page button press: reverts failure labels, then the press does its own work. */
function clearFailures() {
  for (const btn of failedButtons) setLabel(btn, LABELS.get(btn));
  failedButtons.clear();
}

const blobOf = (canvas) => new Promise((res, rej) => canvas ? canvas.toBlob((b) => (b ? res(b) : rej(new Error("no image"))), "image/png") : rej(new Error("no card")));

$("url").addEventListener("input", () => { clearTimeout(timer); onLink(); });
$("source").addEventListener("input", onSource);
for (const id of ["headline", "outlet", "date"]) $(id).addEventListener("input", onField);
$("suppress").addEventListener("change", update);

$("download").addEventListener("click", async () => {
  clearFailures();
  if (!article) return;
  const blob = await blobOf(await update());
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "linkcard.png";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});

$("copyImage").addEventListener("click", async () => {
  clearFailures();
  if (!article) return;
  try {
    // write() must start inside the click (user activation), so hand it a Promise<Blob>
    await navigator.clipboard.write([new ClipboardItem({ "image/png": update().then(blobOf) })]);
    flashCopied($("copyImage"));
  } catch {
    flashFailure($("copyImage"), "Use Download instead");
  }
});

/** Selects the whole Message box, so it can be copied by hand. */
function selectMessage() {
  if (!format.formatted) { $("message").select(); return; }
  $("formatted").focus();
  getSelection().selectAllChildren($("formatted"));
}

const blobAs = (type, data) => new Blob([data], { type });

$("copyMessage").addEventListener("click", async () => {
  clearFailures();
  if (!article) return;
  update(); // the Message is built before update() first awaits, so it is current even mid-typing
  const { text, html } = message;
  try {
    // the write must start inside the click (user activation): nothing is awaited before it
    await (html
      ? navigator.clipboard.write([new ClipboardItem({ "text/plain": blobAs("text/plain", text), "text/html": blobAs("text/html", html) })])
      : navigator.clipboard.writeText(text));
    flashCopied($("copyMessage"));
  } catch {
    selectMessage();
    flashFailure($("copyMessage"), "Select and copy");
  }
});

$("saveSnapshot").addEventListener("click", () => {
  clearFailures();
  if (!snapshot) return;
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(snapshot, null, 2)], { type: "application/json" }));
  a.download = "snapshot.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});

{
  const own = location.origin === "null" ? location.href.split(/[?#]/)[0] : location.origin + location.pathname;
  $("bookmarklet").href = buildBookmarklet(own);
}

/** Card from a Snapshot in the fragment; the fragment stays so a refresh rebuilds it. */
function onFragment() {
  const raw = snapshotFromHash(location.hash);
  if (!raw) return;
  const snap = upgradeSnapshot(raw);
  const a = parseArticle(snap, registry);
  if (!a || !a.link) return;
  $("url").value = a.link;
  const edits = editsFromHash(location.hash);
  if (edits) rememberEdits(a.link, edits);
  show(a, "tab", snap);
}

try {
  registry = await loadRegistry();
  if (location.hash.startsWith("#snapshot=")) onFragment();
  else if ($("url").value) onLink();
} catch (e) {
  showError(`Could not load outlets.yaml: ${e.message}`);
}
