// Talks to our small server (../../server), which holds the API keys.

export type MediaType = "movie" | "tv";
export type ServiceId = "netflix" | "prime" | "max" | "disney" | "apple" | "hulu" | "paramount" | "peacock" | "youtube";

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
  link?: string;
  flatrate: Provider[];
  free: Provider[];
  ads: Provider[];
  rent: Provider[];
  buy: Provider[];
}

export interface LookupResult {
  guessedTitle?: string;
  candidates: Title[];
  sharedLink?: { service: ServiceId; url: string };
}

const BASE = (process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:8787").replace(/\/$/, "");
const APP_KEY = process.env.EXPO_PUBLIC_APP_KEY;

async function get<T>(path: string): Promise<T> {
  const res = await fetch(BASE + path, { headers: APP_KEY ? { "x-app-key": APP_KEY } : {} });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ?? `Request failed (${res.status})`);
  }
  return (await res.json()) as T;
}

export const api = {
  lookup: (text: string) => get<LookupResult>(`/lookup?text=${encodeURIComponent(text)}`),
  title: (mediaType: MediaType, id: number, country: string) =>
    get<{ title: Title; availability: Availability }>(`/title/${mediaType}/${id}?country=${country}`),
  providers: (country: string) => get<{ providers: Provider[] }>(`/providers?country=${country}`),
};
