import { describe, expect, it } from "vitest";
import { handle } from "../src/index";
import { lookup } from "../src/lookup";
import { Tmdb } from "../src/tmdb";

// A fake TMDB that answers from fixtures, so tests need no network or key.
function fakeFetch(routes: Record<string, unknown>): typeof fetch {
  return (async (input: RequestInfo | URL) => {
    const url = new URL(typeof input === "string" ? input : input.toString());
    const key = url.pathname.replace(/^\/3/, "");
    if (!(key in routes)) return new Response("{}", { status: 404 });
    return new Response(JSON.stringify(routes[key]), { headers: { "Content-Type": "application/json" } });
  }) as typeof fetch;
}

const severance = { id: 95396, name: "Severance", first_air_date: "2022-02-17", poster_path: "/p.jpg", media_type: "tv" };
const severanceMovie = { id: 1, title: "Severance", release_date: "2006-08-25", media_type: "movie" };

const routes = {
  "/search/multi": { results: [severanceMovie, { id: 9, name: "Someone", media_type: "person" }, severance] },
  "/find/tt11280740": { movie_results: [], tv_results: [severance] },
  "/tv/95396": severance,
  "/tv/95396/watch/providers": {
    results: {
      US: {
        link: "https://www.themoviedb.org/tv/95396-severance/watch?locale=US",
        flatrate: [{ provider_id: 350, provider_name: "Apple TV+", logo_path: "/a.jpg", display_priority: 5 }],
        buy: [],
      },
    },
  },
};

const tmdb = new Tmdb("test-token", fakeFetch(routes));

describe("lookup", () => {
  it("IMDb link resolves through /find", async () => {
    const r = await lookup("https://www.imdb.com/title/tt11280740/", tmdb);
    expect(r.candidates.map((c) => c.title)).toEqual(["Severance"]);
    expect(r.candidates[0]).toMatchObject({ mediaType: "tv", id: 95396, year: 2022 });
  });

  it("plain text drops people from search results", async () => {
    const r = await lookup("severance", tmdb);
    expect(r.candidates.every((c) => c.mediaType !== ("person" as never))).toBe(true);
    expect(r.candidates).toHaveLength(2);
  });

  it("a year moves the matching title first", async () => {
    const r = await lookup("Severance (2022)", tmdb);
    expect(r.candidates[0]).toMatchObject({ mediaType: "tv", year: 2022 });
  });

  it("service link reads the page title and keeps the link", async () => {
    const r = await lookup("https://www.netflix.com/title/123", tmdb, async () => ({
      title: "Severance | Netflix Official Site",
      type: "video.tv_show",
    }));
    expect(r.guessedTitle).toBe("Severance");
    expect(r.sharedLink).toEqual({ service: "netflix", url: "https://www.netflix.com/title/123" });
    // og:type said TV, so the TV show comes first.
    expect(r.candidates[0]).toMatchObject({ mediaType: "tv" });
  });

  it("a page that can't be read gives no candidates instead of failing", async () => {
    const r = await lookup("https://example.com/x", tmdb, async () => {
      throw new Error("blocked");
    });
    expect(r.candidates).toEqual([]);
  });
});

describe("handler", () => {
  const env = { TMDB_TOKEN: "t" };

  it("returns availability for a title", async () => {
    const res = await handle(new Request("https://w.example/title/tv/95396?country=us"), env, tmdb);
    expect(res.status).toBe(200);
    const body: any = await res.json();
    expect(body.title.title).toBe("Severance");
    expect(body.availability.flatrate[0].name).toBe("Apple TV+");
    expect(body.availability.link).toContain("themoviedb.org");
  });

  it("missing country data gives empty lists", async () => {
    const res = await handle(new Request("https://w.example/title/tv/95396?country=FR"), env, tmdb);
    const body: any = await res.json();
    expect(body.availability.flatrate).toEqual([]);
  });

  it("enforces APP_KEY when set", async () => {
    const res = await handle(new Request("https://w.example/lookup?text=x"), { ...env, APP_KEY: "k" }, tmdb);
    expect(res.status).toBe(401);
  });

  it("rejects empty text", async () => {
    const res = await handle(new Request("https://w.example/lookup?text="), env, tmdb);
    expect(res.status).toBe(400);
  });
});
