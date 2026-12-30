// Outlet registry: loads outlets.yaml and resolves domains to Outlets and Outlets to Theme specs.
import { load } from "../vendor/js-yaml.mjs";
import { TYPEFACES } from "./fonts.js";

/** Bare lowercase hostname without "www.". */
export function hostOf(url) {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return "";
  }
}

/** The Layouts, each with its named `detail` options. The first option is the default. */
const DETAILS = {
  nameplate: ["short-underline", "full-rule", "double-rule", "center-underline", "none"],
  open: ["accent-block", "none", "block-left"],
  bar: ["plain", "dark-edge", "light-edge", "fine-lines"],
  frame: ["logo-tab", "logo-inside"],
  printed: ["line-beside", "line-below"],
};
const ALIGNS = ["left", "center", "right"];
const HEADLINE_ALIGNS = ["left", "center"];
const HEADLINE_CASES = ["normal", "upper"];
const TYPES = ["news", "info"];
const FONTS = Object.keys(TYPEFACES);
const WEIGHTS = Object.keys(TYPEFACES["american-sans"].weights); // every typeface has the same ones
const LOGO_SIZES = ["normal", "large"];
const NAVY = "#2e4a6b";

/** The setting names an entry may hold. */
const NAMES = ["domains", "type", "layout", "detail", "align", "headline_align", "headline_case", "accent", "font", "weight", "background", "text", "logo", "logo_size", "site_icon"];

/** An entry's domains: a list of them, or one without brackets. Whatever is not text is reported and left out. */
function domainsOf(name, value, warn) {
  if (value === undefined) return [];
  const given = Array.isArray(value) ? value : [value];
  const domains = given.filter((d) => typeof d === "string" && d !== "");
  if (domains.length < given.length) warn(name, "domains", "domains must be names, such as [example.com], ignoring the rest");
  return domains;
}

/**
 * Settings of an entry, with defaults applied. An unknown setting is ignored, an unknown value falls back to the
 * default, and so does an entry that holds no settings. Each is reported.
 */
function toSpec(name, entry, listed, warn) {
  const holds = typeof entry === "object" && entry !== null && !Array.isArray(entry);
  if (!holds) warn(name, null, "no settings in this entry, using the defaults");
  const o = holds ? entry : {};
  for (const setting of Object.keys(o)) {
    if (!NAMES.includes(setting)) warn(name, setting, `unknown setting "${setting}", ignored`);
  }
  const valid = (setting, ok, fallback) => {
    const value = o[setting];
    if (value === undefined) return fallback;
    if (value !== null && ok(value)) return value;
    // null is a setting written without a value, such as a color without quotes: "#" starts a comment
    const problem = value === null ? `no value for ${setting}` : `unknown ${setting} "${value}"`;
    warn(name, setting, `${problem}, using ${fallback === null ? "none" : `"${fallback}"`}`);
    return fallback;
  };
  const oneOf = (setting, values, fallback) => valid(setting, (v) => values.includes(v), fallback);
  const color = (setting, fallback) => valid(setting, (v) => /^#[0-9a-f]{6}$/i.test(v), fallback);
  const layout = oneOf("layout", Object.keys(DETAILS), "printed");
  const align = oneOf("align", ALIGNS, layout === "printed" ? "center" : "left");
  return {
    listed,
    type: oneOf("type", TYPES, "news"),
    layout,
    detail: oneOf("detail", DETAILS[layout], DETAILS[layout][0]),
    align,
    headlineAlign: oneOf("headline_align", HEADLINE_ALIGNS, align === "center" ? "center" : "left"),
    headlineCase: oneOf("headline_case", HEADLINE_CASES, "normal"),
    accent: color("accent", NAVY),
    font: oneOf("font", FONTS, "american-sans"),
    weight: oneOf("weight", WEIGHTS, "bold"),
    background: color("background", "#ffffff"),
    text: color("text", "#121212"),
    logo: valid("logo", (v) => typeof v === "string" && v !== "", null), // repo-relative path
    logoSize: oneOf("logo_size", LOGO_SIZES, "normal"),
    siteIcon: valid("site_icon", (v) => typeof v === "boolean", !listed),
  };
}

/**
 * Registry for the outlets.yaml text.
 * Interface: outletForDomain(host), resolveOutlet(host, given), specFor(typedName, host), typeFor(host); `outlets`,
 * the listed Outlets as { name, domains } in list order; and `warnings`, the mistyped settings and shared domains
 * as { outlet, setting, message }, which are also logged.
 */
export function createRegistry(yamlText) {
  const data = load(yamlText) || {};
  const byDomain = new Map();
  const specs = new Map();
  const outlets = [];
  const warnings = [];
  const warn = (outlet, setting, message) => {
    warnings.push({ outlet, setting, message });
    console.warn(`outlets.yaml: ${outlet}: ${message}`);
  };
  for (const [name, o] of Object.entries(data.outlets || {})) {
    specs.set(String(name), toSpec(String(name), o, true, warn));
    const domains = domainsOf(String(name), o?.domains, warn);
    outlets.push({ name: String(name), domains });
    for (const dom of domains) {
      const key = dom.toLowerCase();
      const other = byDomain.get(key);
      if (other && other !== String(name)) warn(String(name), "domains", `domain "${key}" is also listed under "${other}"`);
      byDomain.set(key, String(name));
    }
  }
  const defaultSpec = toSpec("default", data.default === undefined ? {} : data.default, false, warn);

  /** Curated Outlet name for a hostname (subdomains match; "*.example.com" matches only them), or null. */
  function outletForDomain(host) {
    const parts = host.toLowerCase().replace(/^www\./, "").split(".");
    for (let i = 0; i < parts.length - 1; i++) {
      const domain = parts.slice(i).join(".");
      const hit = (i > 0 && byDomain.get(`*.${domain}`)) || byDomain.get(domain);
      if (hit) return hit;
    }
    return null;
  }

  /**
   * Pick the Outlet label. A real name wins; an empty or domain-looking one is
   * replaced by the curated name, else the bare domain.
   */
  function resolveOutlet(host, given = "") {
    given = (given || "").trim();
    if (given && !/^\S+\.\S+$/.test(given)) return given;
    return outletForDomain(host) || given || host;
  }

  /**
   * Theme spec: by the Listed Outlet's name the user typed, then by the article's domain, then the default.
   * Pass no name for one the page gave: that never selects a Theme. Its `listed` says whether the Outlet has its
   * own entry.
   */
  function specFor(typedName, host) {
    return specs.get(typedName) || specs.get(outletForDomain(host) || "") || defaultSpec;
  }

  /** The Outlet's Type, "news" or "info", by the article's domain alone. An unlisted Outlet is "news". */
  function typeFor(host) {
    return specs.get(outletForDomain(host) || "")?.type ?? "news";
  }

  return { outletForDomain, resolveOutlet, specFor, typeFor, outlets, warnings };
}

export async function loadRegistry(url = "outlets.yaml") {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Could not load ${url} (${res.status})`);
  return createRegistry(await res.text());
}
