// Dev script (not shipped, not a test): checks that outlets.yaml, logos/, logos/SOURCES.md, and
// docs/OUTLETS.md agree. Usage: node scripts/check-outlets.mjs
import { readdirSync, readFileSync } from "node:fs";
import { createRegistry } from "../js/outlet-registry.js";
import { load } from "../vendor/js-yaml.mjs";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const problems = [];
const report = (where, message) => problems.push(`${where}: ${message}`.replace(/\s+/g, " "));

/** The cells of each row of the Markdown tables in a file, without their header and divider rows. */
const tableRows = (text) => text.split(/\r?\n/)
  .filter((line, i, lines) => line.startsWith("|") && !/^\|\s*---/.test(line) && !/^\|\s*---/.test(lines[i + 1] ?? ""))
  .map((line) => line.split("|").slice(1, -1).map((cell) => cell.trim()));

function done() {
  for (const problem of problems) console.log(problem);
  process.exit(1);
}

/* ---------- outlets.yaml ---------- */

let registry, data;
const log = console.warn;
console.warn = () => {}; // the registry also logs each of its warnings
try {
  const yaml = read("outlets.yaml");
  registry = createRegistry(yaml);
  data = load(yaml) || {};
} catch (e) {
  report("outlets.yaml", `could not be read: ${e.message}`);
  done();
} finally {
  console.warn = log;
}
for (const { outlet, message } of registry.warnings) report("outlets.yaml", `${outlet}: ${message}`);

/* ---------- logos/ ---------- */

// Names are compared as listed, so that a wrong letter case fails on Windows too.
const files = readdirSync(new URL("../logos/", import.meta.url)).filter((f) => !f.startsWith(".") && !f.endsWith(".md"));
const used = new Set();
for (const [name, entry] of [...Object.entries(data.outlets || {}), ["default", data.default]]) {
  const logo = entry?.logo;
  if (typeof logo !== "string" || logo === "") continue; // none, or reported by the registry
  const file = logo.replace(/^logos\//, "").split("?")[0];
  if (logo.startsWith("logos/") && files.includes(file)) used.add(file);
  else {
    const near = files.find((f) => f.toLowerCase() === file.toLowerCase());
    if (near) used.add(near);
    report("outlets.yaml", `${name}: no file ${logo}${near ? `, the file is logos/${near} (letter case counts)` : ""}`);
  }
}
for (const file of files) if (!used.has(file)) report("logos", `${file} is not used by any entry in outlets.yaml`);

/* ---------- logos/SOURCES.md ---------- */

const sources = tableRows(read("logos/SOURCES.md")).map(([cell]) => cell.replaceAll("`", ""));
for (const file of files) {
  const count = sources.filter((s) => s === file).length;
  if (count !== 1) report("logos/SOURCES.md", `${count ? `${count} rows` : "no row"} for ${file}`);
}
for (const file of new Set(sources)) if (!files.includes(file)) report("logos/SOURCES.md", `a row names ${file}, which is not in logos/`);

/* ---------- docs/OUTLETS.md ---------- */

const doc = read("docs/OUTLETS.md");
const listed = new Map(registry.outlets.map(({ name, domains }) => [name, domains.join(", ")]));
const rows = tableRows(doc);
for (const [name, domains] of listed) {
  const count = rows.filter(([cell]) => cell === name).length;
  if (count !== 1) report("docs/OUTLETS.md", `${count ? `${count} rows` : "no row"} for ${name}`);
  for (const [cell, written] of rows) {
    if (cell === name && written !== domains) report("docs/OUTLETS.md", `${name}: web addresses are "${written}", outlets.yaml has "${domains}"`);
  }
}
for (const [name] of rows) if (!listed.has(name)) report("docs/OUTLETS.md", `a row for ${name}, which is not in outlets.yaml`);
const said = doc.match(/for each of these (\d+) outlets/)?.[1];
if (said === undefined) report("docs/OUTLETS.md", `no count: the opening sentence must say "for each of these ${listed.size} outlets"`);
else if (Number(said) !== listed.size) report("docs/OUTLETS.md", `the count is ${said}, outlets.yaml lists ${listed.size} Outlets`);

if (problems.length) done();
console.log(`Outlets OK: ${listed.size} Outlets`);
