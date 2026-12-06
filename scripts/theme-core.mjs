// Reads the colours in src/theme.css and does the colour arithmetic, without
// touching the file system, so the build scripts (check-colours.mjs, sync-svg-colours.mjs)
// can use it. A copy of the website's lib/theme-core.mjs.
//
// Shades are mixed in OKLab, the way browsers compute color-mix(in oklab, ...),
// so a hex code worked out here matches what the page shows.

/** The colours every page, image and figure relies on. */
export const COLOUR_NAMES = /** @type {const} */ ([
  "paper", "surface", "sunken", "line", "line-strong", "ink", "ink-soft", "ink-faint",
  "brand", "on-brand", "brand-strong", "brand-deep", "brand-soft",
  "accent", "accent-soft", "accent-light", "danger", "danger-soft", "ok", "ok-soft", "info",
]);

const toLinear = (c) => {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};
const toByte = (c) => {
  const x = Math.min(1, Math.max(0, c));
  const v = x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055;
  return Math.round(Math.min(1, Math.max(0, v)) * 255);
};

/** "#abc" or "#AABBCC" -> "#aabbcc"; throws on anything else. */
export function normaliseHex(value) {
  const v = String(value).trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(v)) return v;
  if (/^#[0-9a-f]{3}$/.test(v)) return "#" + [...v.slice(1)].map((c) => c + c).join("");
  throw new Error(`"${value}" is not a hex colour like #7a1f2e`);
}

const rgb = (hex) => {
  const h = normaliseHex(hex);
  return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
};

function toOklab(hex) {
  const [r, g, b] = rgb(hex).map(toLinear);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

function fromOklab([L, A, B]) {
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  const r = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  const g = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  const b = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s;
  return "#" + [r, g, b].map((c) => toByte(c).toString(16).padStart(2, "0")).join("");
}

/** color-mix(in oklab, a share, b): `share` is the part of `a`, from 0 to 1. */
export function mixOklab(a, b, share) {
  const A = toOklab(a);
  const B = toOklab(b);
  return fromOklab(A.map((v, i) => v * share + B[i] * (1 - share)));
}

/** A colour with transparency, for code that cannot use color-mix (the share images). */
export function withAlpha(hex, alpha) {
  const [r, g, b] = rgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function luminance(hex) {
  const [r, g, b] = rgb(hex).map(toLinear);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG 2 contrast ratio, rounded down to two decimals (never up). */
export function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return Math.floor(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
}

/** Distance between two colours in OKLab, times 100 (about 2 is barely visible). */
export function distance(a, b) {
  const A = toOklab(a);
  const B = toOklab(b);
  return Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]) * 100;
}

function themeBlock(css) {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const start = text.search(/@theme\b[^{]*\{/);
  if (start < 0) throw new Error("src/theme.css has no @theme block");
  let i = text.indexOf("{", start) + 1;
  const from = i;
  for (let depth = 1; depth > 0; i++) {
    if (i >= text.length) throw new Error("src/theme.css: the @theme block is not closed");
    if (text[i] === "{") depth++;
    if (text[i] === "}") depth--;
  }
  return text.slice(from, i - 1);
}

/**
 * Every --color-* in src/theme.css as a hex code, keyed by name without the
 * prefix ("brand", "brand-strong", ...). Hex values are taken as they are;
 * shades written as color-mix(in oklab, <colour> N%, <colour>) are worked out,
 * where <colour> is var(--color-name), black, white or a hex code.
 */
export function parseTheme(css) {
  const raw = {};
  for (const m of themeBlock(css).matchAll(/--color-([a-z0-9-]+)\s*:\s*([^;]+);/g)) raw[m[1]] = m[2].trim();
  const colours = {};
  const resolve = (name, path) => {
    if (colours[name]) return colours[name];
    if (path.includes(name)) throw new Error(`src/theme.css: --color-${name} refers to itself (${[...path, name].join(" -> ")})`);
    const value = raw[name];
    if (value === undefined) throw new Error(`src/theme.css: --color-${name} is not set`);
    const term = (t) => {
      const v = t.trim();
      if (/^black$/i.test(v)) return "#000000";
      if (/^white$/i.test(v)) return "#ffffff";
      const ref = /^var\(--color-([a-z0-9-]+)\)$/.exec(v);
      if (ref) return resolve(ref[1], [...path, name]);
      return normaliseHex(v);
    };
    let hex;
    const mix = /^color-mix\(\s*in\s+oklab\s*,\s*(.+?)\s+([\d.]+)%\s*,\s*(.+?)\s*\)$/i.exec(value);
    if (mix) hex = mixOklab(term(mix[1]), term(mix[3]), Number(mix[2]) / 100);
    else {
      try {
        hex = normaliseHex(value);
      } catch {
        throw new Error(`src/theme.css: --color-${name}: "${value}" should be a hex code like #7a1f2e, or color-mix(in oklab, var(--color-...) N%, black or white)`);
      }
    }
    colours[name] = hex;
    return hex;
  };
  for (const name of Object.keys(raw)) resolve(name, []);
  const missing = COLOUR_NAMES.filter((n) => !colours[n]);
  if (missing.length) throw new Error(`src/theme.css is missing ${missing.map((n) => `--color-${n}`).join(", ")}`);
  return { colours, raw };
}
