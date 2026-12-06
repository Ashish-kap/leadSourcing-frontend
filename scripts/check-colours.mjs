#!/usr/bin/env node
// npm run check:colours. It also runs by itself before every `npm run build`.
// The same check as the website's (cazalead.com, scripts/check-colours.mjs).
//
// 1. Colours are set in one place, src/theme.css. Anywhere else in src/ and
//    index.html, it stops on:
//      - Tailwind palette classes (bg-blue-600, text-slate-500, ...),
//      - white and black colour classes (text-white, bg-black/50, ...),
//      - colour values in brackets (bg-[#123456], text-[rgb(...)]),
//      - hex, rgb() and hsl() codes, and colour words in style attributes.
//    Use the theme names instead (bg-brand, text-ink, text-on-brand, ...).
//    A line can opt out with a "colour-check: allow (reason)" comment on it or
//    on the line above. Google's four logo colours (the "Continue with Google"
//    button) are allowed anywhere.
//    dark: classes are not checked: the app has no dark mode (nothing sets the
//    .dark class), so they never apply.
//    The SVGs in scripts/themed-svgs.mjs (the favicon) keep real colours, so
//    they work outside the page, but each colour must name its theme colour
//    (data-fill="brand") and match it; see scripts/sync-svg-colours.mjs.
// 2. The theme's colours pass the contrast rules (WCAG 2, ratios rounded down).
// 3. Warnings, which do not stop the build: the brand colour close to the
//    colours used for scores, so buttons and scores look alike; and the
//    website's theme (../cazalead/app/theme.css, when that folder sits next to
//    this one) with different colours from this app's.
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { contrast, distance, parseTheme } from "./theme-core.mjs";
import { THEMED_SVGS } from "./themed-svgs.mjs";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const THEME = "src/theme.css";
const WEBSITE_THEME = "../cazalead/app/theme.css";
const SKIP = new Set([THEME]);
const ALLOW = /colour-check:\s*allow/;
// Google's logo has to keep Google's colours.
const GOOGLE_COLOURS = new Set(["#4285f4", "#34a853", "#fbbc05", "#ea4335"]);

const errors = [];
const warnings = [];

// ---------------------------------------------------------------- 1. code
const HUES = "slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose";
const SHADES = "50|[1-9]00|950";
const PROPS = "bg|text|border(?:-[trblxyse])?|from|via|to|ring|ring-offset|fill|stroke|outline|divide|decoration|placeholder|caret|shadow|inset-shadow|drop-shadow|accent";
const VARIANTS = "(?:[\\w\\[\\]=&>:.-]+:)*";
const notDark = (line, m) => !m[0].includes("dark:");
const RULES = [
  {
    what: "Tailwind palette colour",
    re: new RegExp(`(?<![\\w-])${VARIANTS}(?:${PROPS})-(?:${HUES})-(?:${SHADES})(?:\\/\\d+)?(?![\\w-])`, "g"),
    hint: "use a theme name: text-ink, text-ink-soft, bg-sunken, border-line, text-brand, bg-brand-soft, text-ok, text-accent, text-danger and so on",
    keep: notDark,
  },
  {
    what: "white or black colour class",
    re: new RegExp(`(?<![\\w-])${VARIANTS}(?:${PROPS})-(?:white|black)(?:\\/[\\d.]+|\\/\\[[\\d.]+\\])?(?![\\w-])`, "g"),
    hint: "text-on-brand on brand colours and the dark panel, bg-surface for white, text-ink or bg-ink for black",
    keep: notDark,
  },
  {
    what: "colour value in brackets",
    re: /(?<![\w-])[\w:[\]=&>.-]*-\[(?:#|rgba?\(|hsla?\(|oklch\(|hwb\()[^\]\s]*\]/g,
    hint: "add the colour to src/theme.css and use its name",
    keep: notDark,
  },
  {
    what: "hex colour",
    re: /(?<![\w&/#-])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\w-])/g,
    hint: "colours are set in src/theme.css; use var(--color-<name>) or a theme class",
    keep: (line, m) => {
      if (GOOGLE_COLOURS.has(m[0].toLowerCase())) return false;
      const before = line.slice(0, m.index);
      if (/(?:href|to)=\{?["'`]$/.test(before)) return false; // a link to an id on the page
      // three or four characters: only where a colour would go
      if (m[0].length <= 5 && !/(?:[=:(,]\s*["'`]?|["'`])$/.test(before)) return false;
      return true;
    },
  },
  {
    what: "rgb() or hsl() colour",
    re: /(?<![\w-])(?:rgba?|hsla?|oklch|hwb)\(/g,
    hint: "colours are set in src/theme.css; for transparency use a theme class with /opacity or color-mix(in oklab, var(--color-<name>) N%, transparent)",
  },
  {
    what: "colour word in a style",
    re: /(?:fill|stroke|color|background|backgroundColor|borderColor|stopColor|stop-color)\s*[=:]\s*\{?["'`](?:white|black|red|green|blue|yellow|orange|purple|gray|grey|pink)["'`]/g,
    hint: "use a theme colour: var(--color-<name>)",
  },
];
const CSS_WORDS = { what: "colour word in CSS", re: /(?<![\w-])(?:white|black)(?![\w-])/g, hint: "use var(--color-surface), var(--color-ink) or another theme colour" };

function walk(dir, out = []) {
  for (const name of readdirSync(path.join(ROOT, dir))) {
    const rel = path.posix.join(dir, name);
    if (statSync(path.join(ROOT, rel)).isDirectory()) walk(rel, out);
    else out.push(rel);
  }
  return out;
}

const codeFiles = [...walk("src"), "index.html"].filter((f) => /\.(tsx?|jsx?|mjs|css|html)$/.test(f) && !SKIP.has(f));

for (const file of codeFiles) {
  let text = readFileSync(path.join(ROOT, file), "utf8");
  if (file.endsWith(".css")) text = text.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, (ch) => (ALLOW.test(c) ? ch : " ")));
  const lines = text.split("\n");
  const rules = file.endsWith(".css") ? [...RULES, CSS_WORDS] : RULES;
  lines.forEach((line, i) => {
    if (ALLOW.test(line) || (i > 0 && ALLOW.test(lines[i - 1]))) return;
    for (const rule of rules) {
      for (const m of line.matchAll(rule.re)) {
        if (rule.keep && !rule.keep(line, m)) continue;
        errors.push(`${file}:${i + 1}: ${rule.what} "${m[0]}". Fix: ${rule.hint}.`);
      }
    }
  });
}

// ------------------------------------------------------------ the theme
let colours;
let raw;
try {
  ({ colours, raw } = parseTheme(readFileSync(path.join(ROOT, THEME), "utf8")));
} catch (e) {
  console.error(`check:colours: ${e.message}`);
  process.exit(1);
}

// ---------------------------------------------------------- themed SVGs
// Every fill, stroke and stop-color names its theme colour and matches it.
const CODE = /#[0-9a-fA-F]{3,8}\b|(?:rgba?|hsla?)\(/;
const NOT_A_COLOUR = new Set(["none", "currentcolor", "transparent", "inherit"]);
for (const file of THEMED_SVGS) {
  const text = readFileSync(path.join(ROOT, file), "utf8");
  const lineAt = (offset) => text.slice(0, offset).split("\n").length;
  for (const m of text.matchAll(/<style[\s\S]*?<\/style>/g)) {
    if (CODE.test(m[0])) errors.push(`${file}:${lineAt(m.index)}: colour code in a <style> block. Fix: put the colour on fill or stroke with a data-fill or data-stroke name.`);
  }
  for (const m of text.matchAll(/<[^<>!]+>/g)) {
    let tag = m[0];
    const where = `${file}:${lineAt(m.index)}`;
    if (tag.includes("var(--color")) {
      errors.push(`${where}: a theme name in place of a colour shows black outside the page. Fix: write the colour and its name, e.g. fill="${colours.brand}" data-fill="brand".`);
      continue;
    }
    for (const attr of ["fill", "stroke", "stop-color"]) {
      const value = tag.match(new RegExp(`\\s${attr}="([^"]*)"`));
      if (!value || value[1].startsWith("url(") || NOT_A_COLOUR.has(value[1].toLowerCase())) continue;
      const label = tag.match(new RegExp(`\\sdata-${attr}="([^"]*)"`));
      if (!label) {
        errors.push(`${where}: ${attr}="${value[1]}" has no theme name. Fix: add data-${attr}="<name>", using a colour name from ${THEME} (ink, line, brand and so on).`);
      } else if (!colours[label[1]]) {
        errors.push(`${where}: data-${attr}="${label[1]}" is not a colour in ${THEME}.`);
      } else if (value[1].toLowerCase() !== colours[label[1]]) {
        errors.push(`${where}: ${attr}="${value[1]}" is out of date: --color-${label[1]} is ${colours[label[1]]}. Fix: run npm run svg:colours.`);
      }
      tag = tag.replace(value[0], "");
    }
    const left = tag.match(CODE);
    if (left) errors.push(`${where}: colour code "${left[0]}" outside fill, stroke and stop-color. Fix: move it to one of those, with its theme name.`);
  }
}

// ------------------------------------------------------------ 2. contrast
// Text over a see-through layer: the layer is blended in sRGB, as browsers do.
function over(fg, alpha, bg) {
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const f = rgb(fg);
  const b = rgb(bg);
  return "#" + f.map((v, i) => Math.round(v * alpha + b[i] * (1 - alpha)).toString(16).padStart(2, "0")).join("");
}

// The brand colour is also the colour of links and highlighted words on the
// cream page, and the sign-in pages' dark panel uses a darker shade of it, so
// it has to be a deep colour. A pale one (a yellow, a light ochre) fails here.
const DEEPER_BRAND = "--color-brand is used for links on the cream page and, darkened, for the dark panel; pick a deeper shade of it";
const ON_BRAND = "--color-on-brand is the text on buttons; the cream #fff8f0 reads on any brand deep enough for links";
// [text, background, minimum, what it is, hint]
const PAIRS = [
  ["ink", "paper", 4.5, "text on the page"],
  ["ink", "surface", 4.5, "text on cards"],
  ["ink", "accent-soft", 4.5, "text in pale brass notices"],
  ["ink", "danger-soft", 4.5, "text in pale red notices"],
  ["ink-soft", "paper", 4.5, "secondary text"],
  ["ink-soft", "surface", 4.5, "secondary text on cards"],
  ["ink-soft", "sunken", 4.5, "secondary text on panels"],
  ["ink-faint", "paper", 3, "form field borders and icons"],
  ["ink-faint", "surface", 3, "form field borders and icons on cards"],
  ["focus", "paper", 3, "the focus ring on the page", "pick a darker --color-focus"],
  ["focus", "surface", 3, "the focus ring on cards", "pick a darker --color-focus"],
  ["brand", "paper", 4.5, "links and brand text", DEEPER_BRAND],
  ["brand", "surface", 4.5, "links on cards", DEEPER_BRAND],
  ["brand", "brand-soft", 4.5, "brand text on pale brand badges", DEEPER_BRAND],
  ["on-brand", "brand", 4.5, "text on the brand colour (buttons)", ON_BRAND],
  ["on-brand", "brand-strong", 4.5, "text on buttons under the pointer", ON_BRAND],
  ["on-brand", "brand-deep", 4.5, "text on the sign-in pages' dark panel", DEEPER_BRAND],
  ["on-brand", "ok", 4.5, "text on green buttons and badges", "pick a deeper --color-ok"],
  ["on-brand", "danger", 4.5, "text on red buttons and badges", "pick a deeper --color-danger"],
  ["on-brand", "accent", 4.5, "text on brass badges", "pick a deeper --color-accent"],
  ["accent", "paper", 4.5, "brass text (warnings, stars)"],
  ["accent", "surface", 4.5, "brass text on cards"],
  ["accent", "accent-soft", 4.5, "brass text on pale brass"],
  ["danger", "paper", 4.5, "error text"],
  ["danger", "surface", 4.5, "error text on cards"],
  ["danger", "danger-soft", 4.5, "error text on pale red"],
  ["ok", "paper", 4.5, "\"good\" text"],
  ["ok", "surface", 4.5, "\"good\" text on cards"],
  ["ok", "ok-soft", 4.5, "\"good\" text on pale green"],
];
// [text, text opacity, layer colour, layer opacity, background, minimum, what it is, hint]
const BLENDS = [
  ["on-brand", 0.7, null, 0, "brand-deep", 4.5, "softer text on the dark panel (text-on-brand/70)", DEEPER_BRAND],
  ...["brand", "accent", "ok", "danger"].map((c) => [
    c, 1, c, 0.12, "surface", 4.5, `${c} text on a light tint of itself (bg-${c}/10 text-${c}); stronger tints need the -soft colours`,
    c === "brand" ? DEEPER_BRAND : `pick a deeper --color-${c}`,
  ]),
];

for (const [fg, bg, min, what, hint] of PAIRS) {
  const ratio = contrast(colours[fg], colours[bg]);
  if (ratio < min) errors.push(`${THEME}: ${what}: --color-${fg} on --color-${bg} is ${ratio} : 1, needs ${min} : 1.${hint ? ` Fix: ${hint}.` : ""}`);
}
for (const [fg, fgAlpha, layer, layerAlpha, bg, min, what, hint] of BLENDS) {
  const base = layer ? over(colours[layer], layerAlpha, colours[bg]) : colours[bg];
  const text = fgAlpha < 1 ? over(colours[fg], fgAlpha, base) : colours[fg];
  const ratio = contrast(text, base);
  if (ratio < min) errors.push(`${THEME}: ${what} is ${ratio} : 1, needs ${min} : 1. Fix: ${hint}.`);
}

// ---------------------------------------------------------- 3. warnings
if (contrast(colours.focus, colours["ink-faint"]) < 3) {
  warnings.push(`--color-focus on --color-ink-faint is ${contrast(colours.focus, colours["ink-faint"])} : 1: a focused field's border is hard to tell from its normal border. Pick a darker --color-focus.`);
}
for (const name of ["danger", "brand"]) {
  const d = distance(colours.focus, colours[name]);
  if (d < 10) warnings.push(`--color-focus is close to --color-${name}, ${d.toFixed(1)} apart: a focused field may look like ${name === "danger" ? "an error" : "a selected or highlighted one"}. Keep --color-focus neutral (ink).`);
}
for (const [name, use] of [["ok", "\"good\""], ["accent", "warnings and \"needs work\""], ["danger", "errors and \"poor\""]]) {
  const d = distance(colours.brand, colours[name]);
  if (d < 10) warnings.push(`--color-brand is close to --color-${name} (${use}), ${d.toFixed(1)} apart: buttons and scores may look alike. Consider moving --color-${name} away from the brand.`);
}
const websiteTheme = path.join(ROOT, WEBSITE_THEME);
if (existsSync(websiteTheme)) {
  try {
    const site = parseTheme(readFileSync(websiteTheme, "utf8")).raw;
    const differ = Object.keys(raw).filter((n) => n in site && site[n] !== raw[n]);
    if (differ.length) {
      warnings.push(`the website (${WEBSITE_THEME}) and the app (${THEME}) have different colours: ` +
        differ.map((n) => `--color-${n} ${site[n]} on the site, ${raw[n]} here`).join("; ") +
        ". Change both, so the site and the app look the same.");
    }
  } catch {
    // the website's file did not parse; its own build reports that
  }
}

// ---------------------------------------------------------------- report
for (const w of warnings) console.warn(`check:colours: warning: ${w}`);
if (errors.length) {
  console.error(`check:colours: ${errors.length} problem${errors.length === 1 ? "" : "s"}:`);
  for (const e of errors) console.error(`  ${e}`);
  process.exit(1);
}
console.log(
  `check:colours: ok. ${codeFiles.length} files and ${THEMED_SVGS.length} themed SVG use theme colours only; ` +
    `${PAIRS.length + BLENDS.length} contrast pairs pass (brand ${colours.brand}).`,
);
