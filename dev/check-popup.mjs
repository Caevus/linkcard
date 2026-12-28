// Dev script (not shipped, not a test): loads the page framed at 800x600, as the extension popup does, in a headless
// Edge or Chrome, checks each Format, and saves a screenshot of each. Needs Node 24, no dependencies.
// Usage: node dev/check-popup.mjs [--fixture name] [--headline text] [--format id] [--out folder]
// Set LINKCARD_BROWSER to the browser's program file if it is not found. Exit code 1 means there is a problem.
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { delimiter, extname, join, resolve, sep } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { encodeSnapshot, FRAGMENT_KEY } from "../js/fragment.js";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const HOST_PATH = "/__popup__"; // made up by the server: a page holding only the frame
const HOST_PAGE = `<!doctype html><meta charset="utf-8"><link rel="icon" href="data:,">
<body style="margin:0"><iframe style="display:block;width:800px;height:600px;border:0"></iframe>`;
const TYPES = {
  ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".yaml": "text/plain", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".woff2": "font/woff2",
};

function findBrowser() {
  const override = process.env.LINKCARD_BROWSER;
  if (override) {
    if (existsSync(override)) return override;
    throw new Error(`LINKCARD_BROWSER points to nothing: ${override}`);
  }
  const { env, platform } = process;
  let paths;
  if (platform === "win32") {
    paths = [env["ProgramFiles(x86)"], env.ProgramFiles, env.LOCALAPPDATA].filter(Boolean).flatMap((dir) =>
      [join(dir, "Microsoft/Edge/Application/msedge.exe"), join(dir, "Google/Chrome/Application/chrome.exe")]);
  } else if (platform === "darwin") {
    paths = ["", env.HOME].flatMap((home) =>
      ["Microsoft Edge", "Google Chrome"].map((app) => `${home}/Applications/${app}.app/Contents/MacOS/${app}`));
  } else {
    const names = ["microsoft-edge", "microsoft-edge-stable", "google-chrome", "google-chrome-stable", "chromium", "chromium-browser"];
    paths = (env.PATH || "").split(delimiter).flatMap((dir) => names.map((name) => join(dir, name)));
  }
  const found = paths.find((p) => existsSync(p));
  if (!found) throw new Error("No Edge or Chrome found. Install one, or set LINKCARD_BROWSER to its program file.");
  return found;
}

function serve(req, res) {
  let path;
  try { path = decodeURIComponent(new URL(req.url, "http://localhost").pathname); } catch { path = ""; }
  const file = join(ROOT, path.endsWith("/") ? `${path}index.html` : path);
  let body = path === HOST_PATH ? HOST_PAGE : null;
  if (body === null && path && file.startsWith(resolve(ROOT) + sep)) {
    try { body = readFileSync(file); } catch {}
  }
  if (body === null) { res.writeHead(404).end(); return; }
  const type = path === HOST_PATH ? "text/html" : TYPES[extname(file)] || "application/octet-stream";
  res.writeHead(200, { "Content-Type": type, "Cache-Control": "no-store" }).end(body);
}

/* The functions below run in the browser: their source text is sent there. `win` is the framed page's window. */

// Runs before any page script, so nothing the page copies reaches the real clipboard.
function captureClipboard() {
  Clipboard.prototype.write = function ([item]) {
    window.copied = Promise.all(item.types.map(async (type) => [type, await (await item.getType(type)).text()]));
    return window.copied.then(() => {});
  };
  Clipboard.prototype.writeText = function (text) {
    window.copied = Promise.resolve([["text/plain", text]]);
    return Promise.resolve();
  };
}

function cardIsDrawn(win) {
  const doc = win.document;
  if (doc.getElementById("result")?.hidden !== false) return false;
  const card = doc.getElementById("card");
  return card.getContext("2d").getImageData(card.width / 2, card.height / 2, 1, 1).data[3] > 0;
}

function measure(win) {
  const doc = win.document;
  const lines = (el) => Math.round(el.getBoundingClientRect().height / parseFloat(win.getComputedStyle(el).lineHeight));
  const shown = (el) => el.getClientRects().length > 0 && win.getComputedStyle(el).visibility !== "hidden";
  const inside = (el) => {
    const r = el.getBoundingClientRect();
    return r.left >= -0.5 && r.top >= -0.5 && r.right <= win.innerWidth + 0.5 && r.bottom <= win.innerHeight + 0.5;
  };
  const row = ["wrapOption", "hint", "warning"].map((id) => doc.getElementById(id)).filter((el) => shown(el) && lines(el) > 0);
  const buttons = [...doc.querySelectorAll("button, summary, .actions a")].filter(shown);
  const page = doc.documentElement;
  return {
    over: { down: page.scrollHeight - page.clientHeight, across: page.scrollWidth - page.clientWidth },
    menuLines: lines(doc.getElementById("formats")),
    rowLines: row.reduce((sum, el) => sum + lines(el), 0),
    rowText: row.map((el) => el.textContent.trim()).join(" | "),
    buttons: buttons.length,
    outside: buttons.filter((el) => !inside(el)).map((el) => el.id || el.textContent.trim()),
  };
}

async function copyMessage(win) {
  const button = win.document.getElementById("copyMessage");
  const label = button.textContent;
  win.copied = null;
  button.click();
  const copied = await win.copied;
  await new Promise((r) => win.setTimeout(r, 50)); // the page relabels the button after the write resolves
  const after = button.textContent;
  button.textContent = label; // so the next screenshot doesn't show "Copied"
  return { copied, after };
}

/* End of browser functions. */

let server, browser, socket, profile, send;
let closing;

/** Stops the server and the browser this run started, and removes the profile. Safe to call more than once. */
const cleanup = () => (closing ??= (async () => {
  server?.close();
  server?.closeAllConnections();
  if (browser?.pid && browser.exitCode === null && browser.signalCode === null) {
    const exited = new Promise((r) => browser.once("exit", r));
    if (socket?.readyState === WebSocket.OPEN) send("Browser.close").catch(() => {});
    else browser.kill();
    await Promise.race([exited, sleep(3000).then(() => browser.kill("SIGKILL"))]);
  }
  if (profile) {
    try {
      rmSync(profile, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 });
    } catch (e) {
      console.error(`Could not remove the temporary profile ${profile}: ${e.message}`);
    }
  }
})());

for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(signal, () => cleanup().then(() => process.exit(130)));

const errors = []; // page errors not yet reported
const takeErrors = () => [...new Set(errors.splice(0))];

/** Opens a DevTools connection to the browser's one page. */
async function connect(exe) {
  profile = mkdtempSync(join(tmpdir(), "linkcard-profile-"));
  browser = spawn(exe, ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`,
    "--no-first-run", "--no-default-browser-check", "about:blank"], { stdio: "ignore" });
  let failed;
  browser.on("error", (e) => (failed = e));
  let port;
  for (let i = 0; i < 150 && !port; i++) {
    if (failed || browser.exitCode !== null) break;
    await sleep(100);
    try { port = readFileSync(join(profile, "DevToolsActivePort"), "utf8").split("\n")[0]; } catch {}
  }
  if (!port) throw new Error(`The browser did not start: ${failed?.message || exe}`);
  const target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === "page");
  socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r, j) => { socket.onopen = r; socket.onerror = () => j(new Error("Could not connect to the browser")); });
  let id = 0;
  const pending = new Map();
  socket.onmessage = ({ data }) => {
    const { id: reply, result, error, method, params } = JSON.parse(data);
    if (reply) {
      const { ok, fail } = pending.get(reply);
      pending.delete(reply);
      error ? fail(new Error(error.message)) : ok(result);
    } else if (method === "Runtime.exceptionThrown") {
      errors.push(params.exceptionDetails.exception?.description?.split("\n")[0] || params.exceptionDetails.text);
    } else if (method === "Runtime.consoleAPICalled" && params.type === "error") {
      errors.push(params.args.map((a) => a.value ?? a.description).join(" "));
    } else if (method === "Log.entryAdded" && params.entry.level === "error") {
      errors.push(`${params.entry.text} ${params.entry.url || ""}`.trim());
    }
  };
  socket.onclose = () => { for (const { fail } of pending.values()) fail(new Error("The browser closed the connection")); };
  send = (method, params = {}) => new Promise((ok, fail) => {
    pending.set(++id, { ok, fail });
    socket.send(JSON.stringify({ id, method, params }));
  });
}

async function evaluate(expression) {
  const { result, exceptionDetails } = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  if (exceptionDetails) throw new Error(exceptionDetails.exception?.description || exceptionDetails.text);
  return result.value;
}
const inFrame = (fn) => evaluate(`(${fn})(document.querySelector("iframe").contentWindow)`);

const quote = (text) => (text.length > 160 ? `${JSON.stringify(text.slice(0, 160))}... (${text.length} chars)` : JSON.stringify(text));

async function run() {
  const { values: options } = parseArgs({
    options: {
      fixture: { type: "string", default: "ap-news" }, headline: { type: "string" },
      format: { type: "string" }, out: { type: "string" },
    },
  });
  const fixtures = join(ROOT, "test/fixtures");
  const file = join(fixtures, `${options.fixture}.snapshot.json`);
  if (!existsSync(file)) {
    const names = readdirSync(fixtures).filter((f) => f.endsWith(".snapshot.json")).map((f) => f.replace(".snapshot.json", ""));
    throw new Error(`No fixture "${options.fixture}". Fixtures: ${names.join(", ")}`);
  }
  const snapshot = JSON.parse(readFileSync(file, "utf8"));
  const exe = findBrowser();

  server = createServer(serve);
  await new Promise((r, j) => server.once("error", j).listen(0, "127.0.0.1", r));
  const origin = `http://127.0.0.1:${server.address().port}`;
  await connect(exe);
  for (const domain of ["Page", "Runtime", "Log"]) await send(`${domain}.enable`);
  await send("Page.addScriptToEvaluateOnNewDocument", { source: `(${captureClipboard})()` });
  await send("Emulation.setDeviceMetricsOverride", { width: 800, height: 600, deviceScaleFactor: 1, mobile: false });
  await send("Page.navigate", { url: origin + HOST_PATH });
  for (let i = 0; i < 50 && !(await evaluate(`!!document.querySelector("iframe")`)); i++) await sleep(100);
  await evaluate(`document.querySelector("iframe").src = ${JSON.stringify(`${origin}/index.html#${FRAGMENT_KEY}${encodeSnapshot(snapshot)}`)}`);
  let drawn = false;
  for (let i = 0; i < 100 && !drawn; i++) {
    await sleep(100);
    drawn = await inFrame(cardIsDrawn);
  }
  if (!drawn) throw new Error(["The page never showed a Card.", ...takeErrors()].join("\n  "));

  if (options.headline !== undefined) {
    await inFrame(`(win) => {
      const field = win.document.getElementById("headline");
      field.value = ${JSON.stringify(options.headline)};
      field.dispatchEvent(new win.Event("input"));
    }`);
    await sleep(600); // the page re-renders 250ms after typing stops
  }

  let formats = await inFrame((win) => [...win.document.querySelectorAll("#formats input")]
    .map((input) => ({ id: input.value, name: input.parentElement.textContent.trim() })));
  if (!formats.length) throw new Error("The page's Format menu is empty.");
  if (options.format !== undefined) {
    const wanted = options.format.toLowerCase();
    const one = formats.filter((f) => f.id === wanted || f.name.toLowerCase() === wanted);
    if (!one.length) throw new Error(`No Format "${options.format}". Formats: ${formats.map((f) => f.id).join(", ")}`);
    formats = one;
  }

  const out = options.out ? resolve(options.out) : mkdtempSync(join(tmpdir(), "linkcard-popup-"));
  mkdirSync(out, { recursive: true });
  console.log(`Fixture ${options.fixture}, framed at 800x600`);
  let total = 0;
  for (const { id, name } of formats) {
    await inFrame(`(win) => win.document.querySelector('#formats input[value="${id}"]').click()`);
    await sleep(300);
    const m = await inFrame(measure);
    const { data } = await send("Page.captureScreenshot", { format: "png" });
    writeFileSync(join(out, `${id}.png`), Buffer.from(data, "base64"));
    const { copied, after } = await inFrame(copyMessage);

    const problems = [];
    const scrolls = [m.over.down > 0 && `${m.over.down}px down`, m.over.across > 0 && `${m.over.across}px across`].filter(Boolean).join(", ");
    if (scrolls) problems.push(`the page scrolls (${scrolls})`);
    if (m.menuLines !== 1) problems.push(`the Format menu takes ${m.menuLines} lines`);
    if (m.rowLines !== 1) problems.push(`the row under the Message takes ${m.rowLines} lines`);
    if (m.outside.length) problems.push(`outside the frame: ${m.outside.join(", ")}`);
    if (!copied) problems.push("Copy message wrote nothing");
    else if (after !== "Copied") problems.push(`Copy message button says "${after}"`);
    problems.push(...takeErrors().map((e) => `page error: ${e}`));
    total += problems.length;

    console.log(`\n${name}: ${problems.length ? "PROBLEM" : "ok"}`);
    for (const p of problems) console.log(`  !! ${p}`);
    console.log(`  scrolls ${scrolls ? "YES" : "no"}, menu lines ${m.menuLines}, row lines ${m.rowLines}, buttons inside ${m.buttons - m.outside.length}/${m.buttons}`);
    console.log(`  row: ${quote(m.rowText)}`);
    for (const [type, text] of copied || []) console.log(`  copies ${type}: ${quote(text)}`);
  }
  console.log(`\n${total ? `${total} PROBLEM(S)` : "No problems"}. Screenshots: ${out}`);
  return total ? 1 : 0;
}

const watchdog = setTimeout(() => {
  console.error("check-popup: gave up after 60 seconds");
  cleanup().then(() => process.exit(1));
}, 60_000);
try {
  process.exitCode = await run();
} catch (e) {
  console.error(`check-popup: ${e.message}`);
  process.exitCode = 1;
} finally {
  clearTimeout(watchdog);
  await cleanup();
}
