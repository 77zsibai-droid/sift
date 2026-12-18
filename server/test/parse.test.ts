import { describe, expect, it } from "vitest";
import { cleanPageTitle, extractUrl, parseShared, readPageMeta, slugToTitle } from "../src/parse";

describe("extractUrl", () => {
  it("finds a link inside a chat message and drops trailing punctuation", () => {
    expect(extractUrl("you HAVE to watch this https://www.netflix.com/title/80234304).")).toBe(
      "https://www.netflix.com/title/80234304",
    );
  });
  it("returns undefined for plain text", () => {
    expect(extractUrl("the bear")).toBeUndefined();
  });
});

describe("parseShared", () => {
  it("plain title", () => {
    expect(parseShared("  Shogun ")).toEqual({ kind: "search", query: "Shogun" });
  });
  it("title with year", () => {
    expect(parseShared("Dune (2021)")).toEqual({ kind: "search", query: "Dune", year: 2021 });
    expect(parseShared("Dune 2021")).toEqual({ kind: "search", query: "Dune", year: 2021 });
  });
  it("TMDB link", () => {
    expect(parseShared("https://www.themoviedb.org/tv/95396-severance")).toEqual({
      kind: "tmdb",
      mediaType: "tv",
      id: 95396,
    });
  });
  it("IMDb link, mobile too", () => {
    expect(parseShared("https://m.imdb.com/title/tt11280740/?ref_=ext_shr")).toEqual({
      kind: "imdb",
      imdbId: "tt11280740",
    });
  });
  it("Netflix link keeps the link for opening the app", () => {
    expect(parseShared("Check this https://www.netflix.com/gb/title/81040344?s=i&trkid=1")).toMatchObject({
      kind: "service",
      service: "netflix",
      url: "https://www.netflix.com/gb/title/81040344?s=i&trkid=1",
    });
  });
  it("Prime Video links", () => {
    expect(parseShared("https://www.primevideo.com/detail/0KRGHGZCHKS920ZQGY5LBRF7MA/")).toMatchObject({
      kind: "service",
      service: "prime",
    });
    expect(parseShared("https://www.amazon.com/gp/video/detail/B0B8TR4ZH9")).toMatchObject({
      kind: "service",
      service: "prime",
    });
  });
  it("Max link", () => {
    expect(parseShared("https://play.max.com/show/12345")).toMatchObject({ kind: "service", service: "max" });
  });
  it("Apple TV link gives a title from the slug", () => {
    expect(parseShared("https://tv.apple.com/us/show/severance/umc.cmc.1srk2goyh2q2zdxcx605w8vtx")).toMatchObject({
      kind: "service",
      service: "apple",
      slugTitle: "severance",
    });
  });
  it("Hulu link strips the trailing id", () => {
    expect(
      parseShared("https://www.hulu.com/series/the-bear-05eb6a8e-90ed-4947-8c0b-e6536cbddd5f"),
    ).toMatchObject({ kind: "service", service: "hulu", slugTitle: "the bear" });
  });
  it("Letterboxd link is a movie with a title hint", () => {
    expect(parseShared("https://letterboxd.com/film/past-lives/")).toMatchObject({
      kind: "page",
      hint: "past lives",
      mediaType: "movie",
    });
  });
  it("JustWatch link", () => {
    expect(parseShared("https://www.justwatch.com/uk/tv-show/slow-horses")).toMatchObject({
      kind: "page",
      hint: "slow horses",
      mediaType: "tv",
    });
  });
  it("YouTube trailer link", () => {
    expect(parseShared("https://youtu.be/xEQP4VVuyrY")).toMatchObject({ kind: "service", service: "youtube" });
  });
  it("unknown site falls back to reading the page", () => {
    expect(parseShared("https://example.com/review/foo")).toEqual({ kind: "page", url: "https://example.com/review/foo" });
  });
  it("empty input", () => {
    expect(parseShared("   ")).toBeUndefined();
  });
});

describe("slugToTitle", () => {
  it("handles dashes, ids and years", () => {
    expect(slugToTitle("dune-part-two-2024")).toBe("dune part two");
    expect(slugToTitle("the-office")).toBe("the office");
  });
});

describe("cleanPageTitle", () => {
  const cases: [string, string][] = [
    ["Severance | Official Trailer | Apple TV+", "Severance"],
    ["Severance | Official Trailer | Apple TV+ - YouTube", "Severance"],
    ["Watch Squid Game | Netflix Official Site", "Squid Game"],
    ["Squid Game: Season 2 | Official Teaser | Netflix", "Squid Game"],
    ["The Bear (TV Series 2022– ) - IMDb", "The Bear"],
    ["Past Lives (2023) - IMDb", "Past Lives"],
    ["Fallout - Official Trailer | Prime Video", "Fallout"],
    ["Shōgun &amp; Friends", "Shōgun & Friends"],
    ["Spider-Man: Across the Spider-Verse", "Spider-Man: Across the Spider-Verse"],
  ];
  for (const [input, want] of cases) {
    it(input, () => expect(cleanPageTitle(input)).toBe(want));
  }
});

describe("readPageMeta", () => {
  it("prefers og:title over <title>", () => {
    const html = `<head><title>Netflix</title><meta property="og:title" content="Wednesday | Netflix Official Site"><meta property="og:type" content="video.tv_show"></head>`;
    expect(readPageMeta(html)).toEqual({ title: "Wednesday | Netflix Official Site", type: "video.tv_show" });
  });
  it("handles content before property", () => {
    expect(readPageMeta(`<meta content="Dune" property="og:title">`).title).toBe("Dune");
  });
  it("falls back to <title>", () => {
    expect(readPageMeta(`<title>Dune &#8211; Part Two</title>`).title).toBe("Dune – Part Two");
  });
});
