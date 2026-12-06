# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react/README.md) uses [Babel](https://babeljs.io/) for Fast Refresh
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react-swc) uses [SWC](https://swc.rs/) for Fast Refresh

## Expanding the ESLint configuration

If you are developing a production application, we recommend updating the configuration to enable type-aware lint rules:

```js
export default tseslint.config({
  extends: [
    // Remove ...tseslint.configs.recommended and replace with this
    ...tseslint.configs.recommendedTypeChecked,
    // Alternatively, use this for stricter rules
    ...tseslint.configs.strictTypeChecked,
    // Optionally, add this for stylistic rules
    ...tseslint.configs.stylisticTypeChecked,
  ],
  languageOptions: {
    // other options...
    parserOptions: {
      project: ['./tsconfig.node.json', './tsconfig.app.json'],
      tsconfigRootDir: import.meta.dirname,
    },
  },
})
```

You can also install [eslint-plugin-react-x](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-x) and [eslint-plugin-react-dom](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-dom) for React-specific lint rules:

```js
// eslint.config.js
import reactX from 'eslint-plugin-react-x'
import reactDom from 'eslint-plugin-react-dom'

export default tseslint.config({
  plugins: {
    // Add the react-x and react-dom plugins
    'react-x': reactX,
    'react-dom': reactDom,
  },
  rules: {
    // other rules...
    // Enable its recommended typescript rules
    ...reactX.configs['recommended-typescript'].rules,
    ...reactDom.configs.recommended.rules,
  },
})
```

## Changing the brand colour

Every colour in the app is set in one file, [`src/theme.css`](src/theme.css), with the same
names and values as the website's (cazalead.com, `app/theme.css` in its repo): paper, ink,
brand, accent and so on. Components use those names (`bg-brand`, `text-ink`, and the
shadcn names such as `bg-primary`, which [`src/index.css`](src/index.css) points at them).
The fonts (Geist, Newsreader for headings) and the corners are set there too.

1. Change `--color-brand` in `src/theme.css`. The hover, dark and pale shades are worked
   out from it, so leave those lines alone.
2. Pick a deep colour. The brand is also the colour of links on the cream page, and the
   sign-in pages' dark panel uses a darker shade of it, so a pale yellow or a light ochre
   will not pass the contrast check.
3. Change the website's `app/theme.css` the same way, so the site and the app match.
   Leave `--color-focus` (the border and ring around a field you are typing in, and around
   a button or link reached with the keyboard) neutral: a ring in the brand colour looks
   like an error. The check warns when it is close to the brand or the error red.
4. Run `npm run build` and deploy.

Before every build, `npm run check:colours` (also run on its own) stops the build if a
colour is typed anywhere outside `src/theme.css`, or if a theme colour fails the contrast
rules, and says which line to change. It warns when the website's theme, if its folder
sits next to this one, has different colours. A line can opt out with a
`colour-check: allow (reason)` comment; Google's own colours on the "Continue with Google"
button are allowed.

The favicon (`public/favicon.svg`) keeps real colours, because the browser shows it outside
the page, and names the theme colour of each one (`data-fill="brand"`).
`npm run svg:colours` rewrites them from `src/theme.css`; it runs by itself before
`npm run dev` and `npm run build`.

## Deploy

The app is deployed to Cloudflare Pages at app.cazalead.com. Build settings, the deploy
commands and the domain setup are in [docs/cloudflare-deploy.md](docs/cloudflare-deploy.md).
