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
  bar: ["plain", "dark-edge", "fine-lines"],
  frame: ["logo-tab", "logo-inside"],
  printed: ["line-beside", "line-below"],
};
const ALIGNS = ["left", "center", "right"];
const FONTS = ["news-serif", "reading-serif", "neutral-sans", "geometric-sans", "american-sans"];
const WEIGHTS = ["regular", "bold", "black"];
const NAVY = "#2e4a6b";

/**
 * Settings of an entry in the new design, with defaults applied. An unknown value falls back to the default
 * and is logged.
 */
function toSettings(name, o, listed) {
  const valid = (setting, ok, fallback) => {
    const value = o[setting];
    if (value === undefined || value === null) return fallback;
    if (ok(value)) return value;
    console.warn(`outlets.yaml: ${name}: unknown ${setting} "${value}", using "${fallback}"`);
    return fallback;
  };
  const oneOf = (setting, values, fallback) => valid(setting, (v) => values.includes(v), fallback);
  const color = (setting, fallback) => valid(setting, (v) => /^#[0-9a-f]{6}$/i.test(v), fallback);
  const layout = oneOf("layout", Object.keys(DETAILS), "printed");
  return {
    listed,
    layout,
    detail: oneOf("detail", DETAILS[layout], DETAILS[layout][0]),
    align: oneOf("align", ALIGNS, layout === "printed" ? "center" : "left"),
    accent: color("accent", NAVY),
    font: oneOf("font", FONTS, "american-sans"),
    weight: oneOf("weight", WEIGHTS, "bold"),
    background: color("background", "#ffffff"),
    text: color("text", "#121212"),
    logo: o.logo ? String(o.logo) : null, // repo-relative path or image link
    siteIcon: valid("site_icon", (v) => typeof v === "boolean", !listed),
  };
}

/** A `header` setting marks an entry of the old design. Every other entry uses the new settings. */
function toSpec(name, o, listed) {
  if (!("header" in o)) return toSettings(name, o, listed);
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
 * Interface: outletForDomain(host), resolveOutlet(host, given), specFor(outletName, host).
 */
export function createRegistry(yamlText) {
  const data = load(yamlText) || {};
  const byDomain = new Map();
  const specs = new Map();
  for (const [name, o] of Object.entries(data.outlets || {})) {
    specs.set(String(name), toSpec(String(name), o, true));
    for (const dom of o.domains || []) byDomain.set(String(dom).toLowerCase(), String(name));
  }
  const defaultSpec = toSpec("default", data.default || {}, false);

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

  return { outletForDomain, resolveOutlet, specFor };
}

export async function loadRegistry(url = "outlets.yaml") {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Could not load ${url} (${res.status})`);
  return createRegistry(await res.text());
}
