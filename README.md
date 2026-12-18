# Sift

Paste or share a friend's link (or type a title). The app works out which show it is, shows which of **your** streaming services has it, and opens that service to play it. iPhone and Android, one Expo (React Native) codebase.

```
app/      Expo app (TypeScript, Expo Router)
server/   Cloudflare Worker that holds API keys and talks to TMDB
```

## Status

Phase 1 of the [plan](https://claude.ai/artifact/D1CtG2kZyiHcsy4GSsiPea):

- [x] Paste a link or type a title, pick from matches
- [x] Link resolver for Netflix, Prime Video, Max, Disney+, Apple TV, Hulu, Paramount+, Peacock, YouTube, IMDb, TMDB, Letterboxd, JustWatch, and any page with a title
- [x] Choose your country and the services you pay for
- [x] Where-to-watch screen: your services first, then free, other subscriptions, rent or buy
- [ ] Share sheet (iOS share extension, Android share target) — phase 3
- [ ] Per-title deep links (Streaming Availability API) — phase 4. For now a tap opens the friend's link if it is from that service, otherwise the service's search page for the title.

## Run it

You need a free TMDB account and its **API Read Access Token** (themoviedb.org → Settings → API).

```bash
# 1. Server
cd server
npm install
cp .dev.vars.example .dev.vars   # paste your TMDB token into it
npm test                          # unit tests, no network needed
npm run dev                       # serves on http://localhost:8787

# 2. App (in another terminal)
cd app
npm install
cp .env.example .env              # point EXPO_PUBLIC_API_URL at the server
npx expo start                    # scan the QR code with Expo Go
```

On a phone, `localhost` is the phone itself: set `EXPO_PUBLIC_API_URL` to your computer's LAN address (e.g. `http://192.168.1.20:8787`, and run `npx wrangler dev --ip 0.0.0.0`), or deploy the server with `npx wrangler deploy` and use its workers.dev URL.

## Data and credits

Title data and where-to-watch data come from [TMDB](https://www.themoviedb.org); the where-to-watch data is provided to TMDB by JustWatch. TMDB's API is free for non-commercial use with attribution. This product uses the TMDB API but is not endorsed or certified by TMDB.
