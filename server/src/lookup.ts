import { cleanPageTitle, parseShared, readPageMeta, type Parsed, type ServiceId } from "./parse";
import type { MediaType, Title, Tmdb } from "./tmdb";

export interface LookupResult {
  parsed?: Parsed;
  /** The title we searched for, when we had to guess it from a page. */
  guessedTitle?: string;
  candidates: Title[];
  /** When the friend sent a streaming-service link, that link opens the
   *  service's app directly, so we keep it. */
  sharedLink?: { service: ServiceId; url: string };
}

const MAX_PAGE_BYTES = 512 * 1024;

export async function fetchPageMeta(url: string, fetcher: typeof fetch = fetch) {
  const u = new URL(url);
  if (u.protocol !== "https:" && u.protocol !== "http:") return {};
  const res = await fetcher(u.toString(), {
    redirect: "follow",
    signal: AbortSignal.timeout(6000),
    headers: {
      // Some sites only return og: tags to link-preview style clients.
      "User-Agent": "Mozilla/5.0 (compatible; Sift/0.1; link preview)",
      Accept: "text/html",
      "Accept-Language": "en",
    },
  });
  if (!res.ok || !res.body) return {};
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (size < MAX_PAGE_BYTES) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    size += value.length;
    // og: tags live in <head>; stop once it has been read.
    if (new TextDecoder().decode(value).includes("</head>")) break;
  }
  await reader.cancel().catch(() => {});
  const html = new TextDecoder().decode(concat(chunks));
  return readPageMeta(html);
}

function concat(chunks: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(chunks.reduce((n, c) => n + c.length, 0));
  let i = 0;
  for (const c of chunks) {
    out.set(c, i);
    i += c.length;
  }
  return out;
}

function typeFromOg(ogType?: string): MediaType | undefined {
  if (!ogType) return undefined;
  if (/movie/i.test(ogType)) return "movie";
  if (/tv_show|episode|series/i.test(ogType)) return "tv";
  return undefined;
}

export async function lookup(
  text: string,
  tmdb: Tmdb,
  pageMeta: (url: string) => Promise<{ title?: string; type?: string }> = (u) => fetchPageMeta(u),
): Promise<LookupResult> {
  const parsed = parseShared(text);
  if (!parsed) return { candidates: [] };

  switch (parsed.kind) {
    case "tmdb":
      return { parsed, candidates: [await tmdb.details(parsed.mediaType, parsed.id)] };

    case "imdb":
      return { parsed, candidates: await tmdb.findByImdb(parsed.imdbId) };

    case "search":
      return { parsed, candidates: await tmdb.search(parsed.query, { year: parsed.year }) };

    case "service":
    case "page": {
      const sharedLink = parsed.kind === "service" ? { service: parsed.service, url: parsed.url } : undefined;
      const fromUrl = parsed.kind === "service" ? parsed.slugTitle : parsed.hint;
      let mediaType = parsed.kind === "page" ? parsed.mediaType : undefined;

      let guessed = fromUrl;
      if (!guessed) {
        const meta = await pageMeta(parsed.url).catch(() => ({}) as { title?: string; type?: string });
        if (meta.title) guessed = cleanPageTitle(meta.title);
        mediaType ??= typeFromOg(meta.type);
      }
      if (!guessed) return { parsed, sharedLink, candidates: [] };
      const candidates = await tmdb.search(guessed, { mediaType });
      return { parsed, sharedLink, guessedTitle: guessed, candidates };
    }
  }
}
