#!/usr/bin/env node
// npm run svg:colours. It also runs by itself before `npm run dev` and
// `npm run build`.
//
// SVG files outside the page, such as the favicon, cannot read the theme's CSS
// variables, so they keep real colours and name the theme colour each one
// stands for:
//
//   <rect fill="#7a1f2e" data-fill="brand" ... />
//
// This script rewrites every labelled fill, stroke and stop-color from
// src/theme.css, so a new brand colour reaches them too. It only writes files
// whose colours are out of date. After changing src/theme.css while
// `npm run dev` is running, run it by hand (or restart the dev server).
//
// The files it looks after are listed in scripts/themed-svgs.mjs. A new one:
// add it there and give each colour its theme name; `npm run check:colours`
// stops the build on a colour without one.
//
// For tests: --theme <file> replaces src/theme.css, and the remaining
// arguments, if any, replace the list.
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseTheme } from "./theme-core.mjs";
import { THEMED_SVGS } from "./themed-svgs.mjs";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const args = process.argv.slice(2);
const at = args.indexOf("--theme");
const themeFile = path.resolve(ROOT, at >= 0 && args[at + 1] ? args[at + 1] : "src/theme.css");
const rest = at >= 0 ? args.filter((_, i) => i !== at && i !== at + 1) : args;
const files = (rest.length ? rest : THEMED_SVGS).map((f) => path.resolve(ROOT, f));

let colours;
try {
  colours = parseTheme(readFileSync(themeFile, "utf8")).colours;
} catch (e) {
  console.error(`svg:colours: ${e.message}`);
  process.exit(1);
}

const problems = [];
let rewritten = 0;
for (const file of files) {
  const name = path.relative(ROOT, file);
  const before = readFileSync(file, "utf8");
  const after = before.replace(/<[^<>]+>/g, (tag, offset) => {
    for (const attr of ["fill", "stroke", "stop-color"]) {
      const label = tag.match(new RegExp(`\\sdata-${attr}="([^"]*)"`));
      if (!label) continue;
      const line = before.slice(0, offset).split("\n").length;
      const hex = colours[label[1]];
      if (!hex) {
        problems.push(`${name}:${line}: data-${attr}="${label[1]}" is not a colour in src/theme.css.`);
        continue;
      }
      const value = new RegExp(`(\\s${attr}=")[^"]*(")`);
      if (!value.test(tag)) {
        problems.push(`${name}:${line}: data-${attr}="${label[1]}" on a tag with no ${attr}. Fix: add ${attr}="${hex}".`);
        continue;
      }
      tag = tag.replace(value, `$1${hex}$2`);
    }
    return tag;
  });
  if (after !== before) {
    writeFileSync(file, after);
    rewritten++;
  }
}

if (problems.length) {
  console.error(`svg:colours: ${problems.length} problem${problems.length === 1 ? "" : "s"}:`);
  for (const p of problems) console.error(`  ${p}`);
  process.exit(1);
}
console.log(
  `svg:colours: ${files.length} file${files.length === 1 ? "" : "s"}, ` +
    (rewritten ? `${rewritten} recoloured` : "all up to date") +
    ` (brand ${colours.brand}).`,
);
