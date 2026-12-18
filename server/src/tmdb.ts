// Minimal TMDB v3 client. Watch-provider data comes from JustWatch via TMDB and
// must be credited to JustWatch and TMDB in the app.

const API = "https://api.themoviedb.org/3";
export const IMAGE_BASE = "https://image.tmdb.org/t/p";

export type MediaType = "movie" | "tv";

export interface Title {
  mediaType: MediaType;
  id: number;
  title: string;
  year?: number;
  overview?: string;
  poster?: string;
}

export interface Provider {
  id: number;
  name: string;
  logo?: string;
  priority: number;
}

export interface Availability {
  /** TMDB's page for this title in this country; it lists all offers. */
  link?: string;
  flatrate: Provider[];
  free: Provider[];
  ads: Provider[];
  rent: Provider[];
  buy: Provider[];
}

export class Tmdb {
  constructor(
    private token: string,
    private fetcher: typeof fetch = fetch,
  ) {}

  private async get<T>(path: string, params: Record<string, string | undefined> = {}): Promise<T> {
    const url = new URL(API + path);
    for (const [k, v] of Object.entries(params)) if (v !== undefined) url.searchParams.set(k, v);
    const res = await this.fetcher(url.toString(), {
      headers: { Authorization: `Bearer ${this.token}`, Accept: "application/json" },
    });
    if (!res.ok) throw new Error(`TMDB ${path} failed: ${res.status}`);
    return (await res.json()) as T;
  }

  async search(query: string, opts: { year?: number; mediaType?: MediaType } = {}): Promise<Title[]> {
    const data = await this.get<{ results: any[] }>("/search/multi", { query, include_adult: "false" });
    let results = data.results.filter((r) => r.media_type === "movie" || r.media_type === "tv").map(toTitle);
    if (opts.mediaType) {
      const same = results.filter((r) => r.mediaType === opts.mediaType);
      if (same.length) results = same;
    }
    if (opts.year) {
      // Put titles from that year first, keep TMDB's order otherwise.
      results = [...results.filter((r) => r.year === opts.year), ...results.filter((r) => r.year !== opts.year)];
    }
    // An exact title match goes first.
    const q = normalize(query);
    results = [...results.filter((r) => normalize(r.title) === q), ...results.filter((r) => normalize(r.title) !== q)];
    return results.slice(0, 6);
  }

  async findByImdb(imdbId: string): Promise<Title[]> {
    const data = await this.get<{ movie_results: any[]; tv_results: any[] }>(`/find/${imdbId}`, {
      external_source: "imdb_id",
    });
    return [
      ...data.movie_results.map((r) => toTitle({ ...r, media_type: "movie" })),
      ...data.tv_results.map((r) => toTitle({ ...r, media_type: "tv" })),
    ];
  }

  async details(mediaType: MediaType, id: number): Promise<Title> {
    const r = await this.get<any>(`/${mediaType}/${id}`);
    return toTitle({ ...r, media_type: mediaType });
  }

  async availability(mediaType: MediaType, id: number, country: string): Promise<Availability> {
    const data = await this.get<{ results: Record<string, any> }>(`/${mediaType}/${id}/watch/providers`);
    const c = data.results?.[country.toUpperCase()] ?? {};
    const list = (xs: any[] | undefined) => (xs ?? []).map(toProvider).sort((a, b) => a.priority - b.priority);
    return {
      link: c.link,
      flatrate: list(c.flatrate),
      free: list(c.free),
      ads: list(c.ads),
      rent: list(c.rent),
      buy: list(c.buy),
    };
  }

  /** All streaming services TMDB knows for a country, for the settings screen. */
  async providers(country: string): Promise<Provider[]> {
    const region = country.toUpperCase();
    const [movie, tv] = await Promise.all([
      this.get<{ results: any[] }>("/watch/providers/movie", { watch_region: region }),
      this.get<{ results: any[] }>("/watch/providers/tv", { watch_region: region }),
    ]);
    const byId = new Map<number, Provider>();
    for (const r of [...movie.results, ...tv.results]) {
      const p: Provider = {
        id: r.provider_id,
        name: r.provider_name,
        logo: r.logo_path ? `${IMAGE_BASE}/w92${r.logo_path}` : undefined,
        priority: r.display_priorities?.[region] ?? r.display_priority ?? 999,
      };
      if (!byId.has(p.id)) byId.set(p.id, p);
    }
    return [...byId.values()].sort((a, b) => a.priority - b.priority);
  }
}

function toTitle(r: any): Title {
  const date: string | undefined = r.release_date || r.first_air_date;
  return {
    mediaType: r.media_type,
    id: r.id,
    title: r.title ?? r.name,
    year: date ? Number(date.slice(0, 4)) : undefined,
    overview: r.overview || undefined,
    poster: r.poster_path ? `${IMAGE_BASE}/w342${r.poster_path}` : undefined,
  };
}

function toProvider(r: any): Provider {
  return {
    id: r.provider_id,
    name: r.provider_name,
    logo: r.logo_path ? `${IMAGE_BASE}/w92${r.logo_path}` : undefined,
    priority: r.display_priority ?? 999,
  };
}

export function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}
