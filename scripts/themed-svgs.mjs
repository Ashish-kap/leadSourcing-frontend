// SVG files that keep real colours named after the theme (data-fill="brand"),
// because they are used outside the page and cannot read its CSS variables.
// scripts/sync-svg-colours.mjs rewrites their colours from src/theme.css and
// scripts/check-colours.mjs checks them. Add a new one here.
export const THEMED_SVGS = ["public/favicon.svg"];
