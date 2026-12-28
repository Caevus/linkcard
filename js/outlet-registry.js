// Outlet registry: loads outlets.yaml and resolves domains to Outlets and Outlets to Theme specs.
import { load } from "../vendor/js-yaml.mjs";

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
  nameplate: ["short-underline", "full-rule", "double-rule"],
  open: ["accent-block", "none"],
  bar: ["plain", "dark-edge", "light-edge", "fine-lines"],
  frame: ["logo-tab", "logo-inside"],
  printed: ["line-beside", "line-below"],
};
const ALIGNS = ["left", "center", "right"];
const HEADLINE_ALIGNS = ["left", "center"];
const FONTS = ["news-serif", "reading-serif", "neutral-sans", "geometric-sans", "american-sans"];
const WEIGHTS = ["regular", "bold", "black"];
const LOGO_SIZES = ["normal", "large"];
const NAVY = "#2e4a6b";

/** The setting names an entry may hold, in the new design and in the old one. */
const NAMES = ["domains", "layout", "detail", "align", "headline_align", "accent", "font", "weight", "background", "text", "logo", "logo_size", "site_icon"];
const OLD_NAMES = ["domains", "background", "text", "accent", "font", "header", "weight", "name_color", "logo"];

/**
 * Settings of an entry in the new design, with defaults applied. An unknown value falls back to the default
 * and is reported.
 */
function toSettings(name, o, listed, warn) {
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
    layout,
    detail: oneOf("detail", DETAILS[layout], DETAILS[layout][0]),
    align,
    headlineAlign: oneOf("headline_align", HEADLINE_ALIGNS, align === "center" ? "center" : "left"),
    accent: color("accent", NAVY),
    font: oneOf("font", FONTS, "american-sans"),
    weight: oneOf("weight", WEIGHTS, "bold"),
    background: color("background", "#ffffff"),
    text: color("text", "#121212"),
    logo: valid("logo", (v) => typeof v === "string" && v !== "", null), // repo-relative path or image link
    logoSize: oneOf("logo_size", LOGO_SIZES, "normal"),
    siteIcon: valid("site_icon", (v) => typeof v === "boolean", !listed),
  };
}

/** A `header` setting marks an entry of the old design. Every other entry uses the new settings. */
function toSpec(name, o, listed, warn) {
  const old = "header" in o;
  for (const setting of Object.keys(o)) {
    if (!(old ? OLD_NAMES : NAMES).includes(setting)) warn(name, setting, `unknown setting "${setting}", ignored`);
  }
  if (!old) return toSettings(name, o, listed, warn);
  return {
    listed,
    background: String(o.background),
    text: String(o.text),
    accent: String(o.accent),
    serif: String(o.font ?? "serif").toLowerCase() !== "sans",
    band: String(o.header).toLowerCase() === "band",
    weight: o.weight ?? "bold",
    nameColor: o.name_color ? String(o.name_color) : null,
    logo: o.logo ? String(o.logo) : null, // repo-relative path or image link
  };
}

/**
 * Registry for the outlets.yaml text.
 * Interface: outletForDomain(host), resolveOutlet(host, given), specFor(outletName, host); `outlets`, the listed
 * Outlets as { name, domains } in list order; and `warnings`, the mistyped settings as { outlet, setting, message },
 * which are also logged.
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
    outlets.push({ name: String(name), domains: (o.domains || []).map(String) });
    for (const dom of o.domains || []) byDomain.set(String(dom).toLowerCase(), String(name));
  }
  const defaultSpec = toSpec("default", data.default || {}, false, warn);

  /** Curated Outlet name for a hostname (subdomains match), or null. */
  function outletForDomain(host) {
    const parts = host.toLowerCase().replace(/^www\./, "").split(".");
    for (let i = 0; i < parts.length - 1; i++) {
      const hit = byDomain.get(parts.slice(i).join("."));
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
   * Theme spec: by Outlet name, then by the article's domain, then the default.
   * Its `listed` says whether the Outlet has its own entry.
   */
  function specFor(outletName, host) {
    return specs.get(outletName) || specs.get(outletForDomain(host) || "") || defaultSpec;
  }

  return { outletForDomain, resolveOutlet, specFor, outlets, warnings };
}

export async function loadRegistry(url = "outlets.yaml") {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Could not load ${url} (${res.status})`);
  return createRegistry(await res.text());
}
