// Link previews for shared searches (/share/<id>), run by Cloudflare Pages
// before the app. It replaces the Vercel middleware.ts.
//
// Social crawlers (X, LinkedIn, Slack, WhatsApp...) don't run JavaScript, so
// the app's empty index.html would give them no title or image. For those
// user agents this Function returns the backend's OG page for the share, which
// carries the per-share Open Graph tags. Everyone else gets the app as usual
// (next() serves index.html through the single-page-app fallback).
//
// Needs the VITE_BACKEND_HOST variable in the Pages project's settings (the
// same backend address as the build's VITE_BACKEND_HOST). Without it, or if the
// backend fails, crawlers just get the app page. See docs/cloudflare-deploy.md.

interface Env {
  VITE_BACKEND_HOST?: string;
}

interface Context {
  request: Request;
  env: Env;
  params: { path?: string | string[] };
  next: () => Promise<Response>;
}

const BOT_UA =
  /bot|crawler|spider|facebookexternalhit|twitterbot|slackbot|discordbot|telegrambot|whatsapp|linkedinbot|redditbot|pinterest|embedly|quora link preview|vkshare/i;

export async function onRequestGet({ request, env, params, next }: Context): Promise<Response> {
  // /share/<id> or /share/<id>/ only; anything deeper is left to the app.
  const segments = ([] as string[]).concat(params.path ?? []).filter(Boolean);
  const id = segments.length === 1 ? segments[0] : "";
  if (!/^[a-f0-9]+$/i.test(id)) return next();

  const ua = request.headers.get("user-agent") || "";
  if (!BOT_UA.test(ua)) return next();

  const backend = (env.VITE_BACKEND_HOST || "").trim().replace(/\/+$/, "");
  if (!backend) return next();

  try {
    const r = await fetch(`${backend}/api/v1/share/${id}/og`, {
      headers: { "user-agent": ua },
    });
    // A missing share is the backend's answer to give (404); a backend that
    // is down shouldn't break the link, so crawlers then get the app page.
    if (r.status >= 500) return next();
    return r;
  } catch {
    return next();
  }
}
