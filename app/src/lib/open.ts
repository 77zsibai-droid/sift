// Works out which link to open for a service, and opens it.
//
// Phase 1 uses TMDB's data, which names services but has no per-title links.
// So, in order of preference:
//   1. the link the friend shared, if it is from this service (opens the exact title);
//   2. the service's own search page for the title (on phones these web links
//      usually hand off to the installed app; NOT YET VERIFIED per service);
//   3. TMDB's "where to watch" page, which links to every offer.
// Phase 4 replaces 2 with per-title links from the Streaming Availability API.

import { Linking } from "react-native";
import type { ServiceId } from "./api";

interface ServiceInfo {
  id: ServiceId;
  /** Matches TMDB provider names, e.g. "Amazon Prime Video". */
  match: RegExp;
  search?: (q: string) => string;
}

// Search URL formats are best guesses, to check on real phones.
const SERVICES: ServiceInfo[] = [
  { id: "netflix", match: /^netflix/i, search: (q) => `https://www.netflix.com/search?q=${q}` },
  { id: "prime", match: /prime video/i, search: (q) => `https://www.primevideo.com/search?phrase=${q}` },
  { id: "max", match: /^(max|hbo max)\b/i, search: (q) => `https://play.max.com/search?q=${q}` },
  { id: "disney", match: /disney/i, search: (q) => `https://www.disneyplus.com/search?q=${q}` },
  { id: "apple", match: /^apple tv/i, search: (q) => `https://tv.apple.com/search?term=${q}` },
  { id: "hulu", match: /^hulu/i, search: (q) => `https://www.hulu.com/search?q=${q}` },
  { id: "paramount", match: /^paramount/i, search: (q) => `https://www.paramountplus.com/search/?q=${q}` },
  { id: "peacock", match: /^peacock/i, search: (q) => `https://www.peacocktv.com/search?q=${q}` },
  { id: "youtube", match: /^youtube/i, search: (q) => `https://www.youtube.com/results?search_query=${q}` },
];

export function serviceFor(providerName: string): ServiceInfo | undefined {
  return SERVICES.find((s) => s.match.test(providerName));
}

export function linkFor(opts: {
  providerName: string;
  title: string;
  tmdbLink?: string;
  sharedLink?: { service: ServiceId; url: string };
}): string | undefined {
  const service = serviceFor(opts.providerName);
  if (service && opts.sharedLink?.service === service.id) return opts.sharedLink.url;
  if (service?.search) return service.search(encodeURIComponent(opts.title));
  return opts.tmdbLink;
}

export async function openLink(url: string): Promise<void> {
  await Linking.openURL(url);
}
