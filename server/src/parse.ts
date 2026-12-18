// Turns whatever a friend shared (a link, a message with a link in it, or a
// plain title) into something we can look up.

export type ServiceId =
  | "netflix"
  | "prime"
  | "max"
  | "disney"
  | "apple"
  | "hulu"
  | "paramount"
  | "peacock"
  | "youtube";

export type Parsed =
  /** A TMDB id we can use directly. */
  | { kind: "tmdb"; mediaType: "movie" | "tv"; id: number }
  /** An IMDb id, looked up through TMDB's /find endpoint. */
  | { kind: "imdb"; imdbId: string }
  /** A link from a streaming service. We keep the link (it opens that app) and
   *  read the page title to find out which show it is. */
  | { kind: "service"; service: ServiceId; url: string; slugTitle?: string }
  /** Any other link: read the page title. hint is a title guess from the URL. */
  | { kind: "page"; url: string; hint?: string; mediaType?: "movie" | "tv" }
  /** Plain text to search for. */
  | { kind: "search"; query: string; year?: number };

const URL_RE = /https?:\/\/[^\s<>"']+/i;

export function extractUrl(text: string): string | undefined {
  const m = text.match(URL_RE);
  if (!m) return undefined;
  // Strip punctuation that often trails a link in chat messages.
  return m[0].replace(/[).,!?;:]+$/, "");
}

/** "the-white-lotus" -> "the white lotus"; drops trailing ids and years. */
export function slugToTitle(slug: string): string {
  return decodeURIComponent(slug)
    .replace(/[-_]+/g, " ")
    .replace(/\b(19|20)\d{2}\b\s*$/, "")
    .replace(/\s+\d+$/, "")
    .trim();
}

function hostIs(host: string, domain: string): boolean {
  return host === domain || host.endsWith("." + domain);
}

export function parseShared(input: string): Parsed | undefined {
  const text = input.trim();
  if (!text) return undefined;

  const raw = extractUrl(text);
  if (!raw) return parseQuery(text);

  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return parseQuery(text);
  }
  const host = url.hostname.toLowerCase();
  const path = url.pathname;
  const href = url.toString();
  let m: RegExpMatchArray | null;

  if (hostIs(host, "themoviedb.org")) {
    if ((m = path.match(/\/(movie|tv)\/(\d+)/))) {
      return { kind: "tmdb", mediaType: m[1] as "movie" | "tv", id: Number(m[2]) };
    }
  }

  if (hostIs(host, "imdb.com")) {
    if ((m = path.match(/\/title\/(tt\d+)/))) return { kind: "imdb", imdbId: m[1] };
  }

  if (hostIs(host, "letterboxd.com") || host === "boxd.it") {
    if ((m = path.match(/\/film\/([^/]+)/))) {
      return { kind: "page", url: href, hint: slugToTitle(m[1]), mediaType: "movie" };
    }
    return { kind: "page", url: href, mediaType: "movie" };
  }

  if (hostIs(host, "justwatch.com")) {
    // e.g. /us/tv-show/severance, /uk/movie/dune-part-two, /de/serie/dark
    if ((m = path.match(/\/[a-z]{2}\/([^/]+)\/([^/]+)/))) {
      const kind = m[1];
      const mediaType = kind === "movie" || kind === "film" ? "movie" : "tv";
      return { kind: "page", url: href, hint: slugToTitle(m[2]), mediaType };
    }
  }

  if (hostIs(host, "netflix.com")) return { kind: "service", service: "netflix", url: href };

  if (hostIs(host, "primevideo.com") || (hostIs(host, "amazon.com") && path.includes("/video/")) || host === "amzn.to" || host === "a.co") {
    return { kind: "service", service: "prime", url: href };
  }

  if (hostIs(host, "max.com") || hostIs(host, "hbomax.com")) return { kind: "service", service: "max", url: href };

  if (hostIs(host, "disneyplus.com")) {
    // e.g. /movies/encanto/..., /series/the-bear/...
    m = path.match(/\/(?:[a-z]{2}-[a-z]{2}\/)?(?:movies|series|browse)\/([^/]+)/i);
    const slug = m && m[1] && !m[1].startsWith("entity-") ? slugToTitle(m[1]) : undefined;
    return { kind: "service", service: "disney", url: href, slugTitle: slug };
  }

  if (host === "tv.apple.com") {
    // e.g. /us/show/severance/umc.cmc.xxx
    m = path.match(/\/(?:show|movie)\/([^/]+)\//);
    return { kind: "service", service: "apple", url: href, slugTitle: m ? slugToTitle(m[1]) : undefined };
  }

  if (hostIs(host, "hulu.com")) {
    m = path.match(/\/(?:series|movie)\/([^/]+)/);
    // Hulu slugs end in a UUID: "only-murders-in-the-building-0f7b...".
    const slug = m ? m[1].replace(/-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "") : undefined;
    return { kind: "service", service: "hulu", url: href, slugTitle: slug ? slugToTitle(slug) : undefined };
  }

  if (hostIs(host, "paramountplus.com")) {
    m = path.match(/\/(?:shows|movies)\/([^/]+)/);
    return { kind: "service", service: "paramount", url: href, slugTitle: m ? slugToTitle(m[1]) : undefined };
  }

  if (hostIs(host, "peacocktv.com")) return { kind: "service", service: "peacock", url: href };

  if (hostIs(host, "youtube.com") || host === "youtu.be") {
    return { kind: "service", service: "youtube", url: href };
  }

  return { kind: "page", url: href };
}

function parseQuery(text: string): Parsed {
  // "Severance (2022)" or "Dune 2021" -> year hint.
  const m = text.match(/^(.*?)[\s(]+((?:19|20)\d{2})\)?\s*$/);
  if (m && m[1].trim()) return { kind: "search", query: m[1].trim(), year: Number(m[2]) };
  return { kind: "search", query: text };
}

/** Cleans a page or video title down to the show name, e.g.
 *  "Severance | Official Trailer | Apple TV+" -> "Severance". */
export function cleanPageTitle(title: string): string {
  let t = decodeEntities(title).trim();
  t = t.replace(/\s*[-|–—]\s*YouTube\s*$/i, "");
  t = t.replace(/^Watch\s+/i, "");
  // Keep the first segment when the title is split with | or – or —.
  t = t.split(/\s+[|–—]\s+|\s+-\s+(?=(?:Netflix|Prime Video|Max|HBO|Disney|Apple TV|Hulu|Peacock|Paramount|Official|Season|Trailer|Letterboxd|IMDb))/i)[0];
  t = t.replace(/\s*\((?:TV Series|TV Mini Series|TV Movie)[^)]*\)\s*/i, " ");
  t = t.replace(/\s*\(\d{4}\)\s*$/, "");
  t = t.replace(/\s*[:|-]?\s*(?:Official\s+)?(?:Final\s+)?(?:Teaser\s+)?Trailer.*$/i, "");
  t = t.replace(/\s*[:|-]?\s*Season\s+\d+.*$/i, "");
  t = t.replace(/\s*(?:on|\|)\s*(?:Netflix|Prime Video|Disney\+|Apple TV\+?|Max|Hulu)\s*$/i, "");
  t = t.replace(/\s*[-–—:]\s*IMDb\s*$/i, "");
  t = t.replace(/[\s:|-]+$/, "");
  return t.trim();
}

export function decodeEntities(s: string): string {
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&");
}

/** Pulls og:title (or <title>) and og:type from HTML. */
export function readPageMeta(html: string): { title?: string; type?: string } {
  const meta = (prop: string) => {
    const re1 = new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]*content=["']([^"']*)["']`, "i");
    const re2 = new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${prop}["']`, "i");
    return html.match(re1)?.[1] ?? html.match(re2)?.[1];
  };
  const title = meta("og:title") ?? html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1];
  return { title: title ? decodeEntities(title).trim() : undefined, type: meta("og:type") };
}
