# Deploying app.cazalead.com on Cloudflare Pages

Moved from Vercel in December 2026, after Vercel disabled the account's deployments
(`402 DEPLOYMENT_DISABLED`). The app is a static Vite build, so Cloudflare Pages serves it for
free; the backend stays on Railway (`api.cazalead.com`).

## What replaced what

| On Vercel | On Cloudflare | File |
|---|---|---|
| `vercel.json` rewrite of every path to `/index.html` | Pages' single-page-app fallback: with no `404.html` in `dist/`, any path that isn't a file gets `index.html` | (built in) |
| `vercel.json` redirects `/privacy`, `/terms` → cazalead.com | `_redirects` | `public/_redirects` |
| `middleware.ts`: crawlers on `/share/<id>` get the backend's OG page | Pages Function | `functions/share/[[path]].ts` |
| `@vercel/analytics` | removed (Google Analytics via `VITE_GA_MEASUREMENT_ID` stays) | `src/App.tsx` |
| — | Long cache for `/assets/*`, noindex on `*.pages.dev` | `public/_headers` |

## Build settings: `.env.production.local`

`vite build` reads `.env`, then `.env.production.local` on top. **`.env` holds the development
values** (localhost backend, maintenance banner on), so every variable must be overridden in
`.env.production.local` **in the repository root** (next to `package.json`; git ignores it),
with the production values:

`VITE_API_BASE_URL`, `VITE_BACKEND_HOST`, `VITE_RETURN_URL`, `VITE_GOOGLE_CLIENT_ID`,
`VITE_GA_MEASUREMENT_ID`, `VITE_PLAN_STARTER`, `VITE_PLAN_PRO`, `VITE_PLAN_BUSINESS`,
`VITE_MAINTENANCE_ENABLED` (and the other `VITE_MAINTENANCE_*` when a window is planned).

A variable missing from `.env.production.local` silently takes the development value from `.env`.
After building, `grep -l localhost dist/assets/*.js` must print nothing.

## Deploy (wrangler, from this folder)

First time:

```bash
npx wrangler login
npm run build
npx wrangler pages project create cazalead-app --production-branch cloudflare
# the share-preview Function reads the backend address at run time:
npx wrangler pages secret put VITE_BACKEND_HOST --project-name cazalead-app
npx wrangler pages deploy dist --project-name cazalead-app --branch cloudflare
```

Every update:

```bash
npm run build
npx wrangler pages deploy dist --project-name cazalead-app --branch cloudflare
```

The project was created with `cloudflare` as its production branch, so `--branch cloudflare`
makes it the live deployment; any other branch name creates a preview. (To use `main` instead,
change it under the project's Settings → Builds → Branch control, then deploy with
`--branch main`.) The output folder is `dist` (Vite), not `out`. Run the commands from this
folder so `functions/` is uploaded too.

## Domain

`app.cazalead.com` is in the cazalead.com Cloudflare zone. Workers & Pages → cazalead-app →
Custom domains → Set up a custom domain → `app.cazalead.com`. If it reports an existing record,
delete the old `app` record (Vercel's) under DNS and add the domain again. Don't touch the
`api` record (Railway backend), MX (Zoho mail) or TXT records.

The backend's CORS list, Google sign-in and Paddle all expect `https://app.cazalead.com`, so on
`cazalead-app.pages.dev` the app loads but sign-in and API calls fail. Test those on the real
domain.

## Local preview with the share Function

`npm run build`, then
`npx wrangler pages dev dist --binding VITE_BACKEND_HOST=https://api.cazalead.com` and open
http://localhost:8788. `npm run dev` works as before but has no share previews.
