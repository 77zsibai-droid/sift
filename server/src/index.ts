// Cloudflare Worker that sits between the phone app and the data APIs, so API
// keys never ship inside the app.
//
//   GET /lookup?text=<shared text or link>
//   GET /title/:mediaType/:id?country=US
//   GET /providers?country=US

import { lookup } from "./lookup";
import { Tmdb, type MediaType } from "./tmdb";

export interface Env {
  /** TMDB "API Read Access Token" (a long token starting with eyJ). */
  TMDB_TOKEN: string;
  /** Optional shared secret. When set, requests need an x-app-key header. */
  APP_KEY?: string;
}

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "x-app-key, content-type",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};

function json(body: unknown, status = 200, maxAge = 0): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": maxAge ? `public, max-age=${maxAge}` : "no-store",
      ...CORS,
    },
  });
}

function country(url: URL): string {
  const c = (url.searchParams.get("country") ?? "US").toUpperCase();
  return /^[A-Z]{2}$/.test(c) ? c : "US";
}

export async function handle(req: Request, env: Env, tmdb = new Tmdb(env.TMDB_TOKEN)): Promise<Response> {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "GET") return json({ error: "method not allowed" }, 405);
  if (env.APP_KEY && req.headers.get("x-app-key") !== env.APP_KEY) return json({ error: "unauthorized" }, 401);
  if (!env.TMDB_TOKEN) return json({ error: "server is missing TMDB_TOKEN" }, 500);

  const url = new URL(req.url);
  try {
    if (url.pathname === "/lookup") {
      const text = url.searchParams.get("text")?.slice(0, 2000) ?? "";
      if (!text.trim()) return json({ error: "text is required" }, 400);
      return json(await lookup(text, tmdb));
    }

    const m = url.pathname.match(/^\/title\/(movie|tv)\/(\d+)$/);
    if (m) {
      const mediaType = m[1] as MediaType;
      const id = Number(m[2]);
      const [title, availability] = await Promise.all([
        tmdb.details(mediaType, id),
        tmdb.availability(mediaType, id, country(url)),
      ]);
      return json({ title, availability }, 200, 3600);
    }

    if (url.pathname === "/providers") return json({ providers: await tmdb.providers(country(url)) }, 200, 86400);

    return json({ error: "not found" }, 404);
  } catch (err) {
    console.error(err);
    return json({ error: "upstream lookup failed" }, 502);
  }
}

export default {
  fetch: (req: Request, env: Env) => handle(req, env),
};
