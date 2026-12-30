# CLAUDE.md

@AGENTS.md

## Project Overview
"find ur coffee" (live at https://bunnybeanz.com): a local coffee roaster matchmaker. A user picks a city, answers a 4-question taste survey, and gets matched to whole-bean bags from nearby roasters (Shopify Catalog) plus other local roasters. Built with Next.js 16 (App Router), React 19, Tailwind CSS v4, TypeScript, and the Gemini API. The project was built in Cursor (Oct–Nov 2026) and moved to Claude Code in Dec 2026.

## Hosting & Deployment
- Code: GitHub `chenawc/coffee-finder-2`, branch `main`. Railway auto-deploys every push to `main` (service `coffee-finder-2`, environment `production`), so pushing = shipping to production.
- Domain: managed in Cloudflare. `www.bunnybeanz.com` points at the Railway service. The bare `bunnybeanz.com` redirects (301) to `www` through a Cloudflare Redirect Rule, using a proxied placeholder `A` record (set up Dec 23, 2026).
- Deploy check: https://www.bunnybeanz.com/test shows the live commit SHA (`app/test/page.tsx`, hidden from search engines).
- Railway variables: `GEMINI_API_KEY`, `CRON_SECRET`, `UNLIMITED_IPS`, `NEXT_PUBLIC_GA_MEASUREMENT_ID`, and `CACHE_DIR=/data` (confirmed set Dec 8, 2026) with a persistent Railway volume mounted at `/data` so caches survive deploys.
- GitHub Action `.github/workflows/precompute.yml` (monthly, 1st of the month 08:00 UTC, also manual) calls `POST /api/precompute` using repo secrets `PRECOMPUTE_URL` and `CRON_SECRET`. `CRON_SECRET` must match on GitHub and Railway.
- Local: `.env.local` holds `GEMINI_API_KEY` (and optionally the GA ID). Never commit env files.

## Key Commands
- Dev server: `npm run dev` (http://localhost:3000)
- Build: `npm run build`
- Lint: `npm run lint`
- No test suite exists; check changes by running the build and clicking through the flow locally.

## User Flow (pages)
1. `/` landing: bunny logo, "find ur coffee", one-line description, city dropdown ("what city r u in?"), "start survey" button. (Landing and city picker were merged into one page.)
2. `/explore/flavors` → `/explore/process` → `/explore/milk` → `/explore/adventure`: circle buttons with bunny images, one choice each.
3. `/explore/matching`: wait page ("please wait while we find the best coffee to match your taste budz") with a static bunny image and a progress bar of pipeline steps (`lib/match-progress.ts`).
4. `/explore/taste`: Gemini's taste summary + coffee attributes.
5. `/explore/picks`: "ooo we got u" header with taste chips, "bags we dug up for u" (3 bags, expandable to 10), "more nearby roasters" h-scroll, and a "see all local roasters" button at the bottom.
6. `/los-angeles`, `/san-francisco`, `/new-york` (`app/[city]/`): public, server-rendered city pages for search engines, listing roasters with Shopify bags by neighborhood (`lib/metro-areas.ts`). No survey or saved city needed. Sticky footer button leads to the survey.
   - Cities are listed in `CITY_PAGES` (`lib/city-pages.ts`), which drives the home page links, `app/sitemap.ts`, and every "see all local roasters" link. A new city needs an entry there and in `AVAILABLE_CITIES`.
   - The pages hide subscriptions, wholesale, bulk and green coffee (`lib/city-page-roasters.ts`).
   - If saved data is missing, the page returns a temporary error after 10 seconds while the list keeps loading in the background.
   - `/explore/roasters` is the retired directory address. It forwards to the chosen city's page, or home.
- Survey answers and results are kept in browser localStorage (`lib/storage.ts`).

## Matching Pipeline (server)
- Roaster discovery: Photon/Overpass map search within 25 miles (`NEARBY_RADIUS_MILES` in `lib/geo.ts`) AND Gemini "top 50 roasters in the city" (`lib/gemini-city-roasters.ts`), always both. Gemini names are matched to map hits, otherwise pinned to the city. Photon network errors return an empty list rather than failing.
- Chains with over 20 locations are excluded via the blacklist in `lib/chain-shops.ts`.
- Bags: all Shopify Catalog bags for all found roasters (`lib/shopify-catalog.ts`, Shopify UCP MCP endpoint). Bags only count when the shop name really is that roaster (`lib/seller-match.ts`), because catalog search also returns similarly named companies.
- Gemini ranks: taste match → top 10 bags, max 1 bag per roaster (`lib/bag-limits.ts`). "More nearby roasters" are picked by Gemini from the leftovers (roasters without catalog bags, or with bags that missed the top 10).
- Gemini models: primary plus a long fallback chain of other Gemini variants on the same key (`lib/gemini.ts`). Quota errors (429) do not fall through.
- No local taste fallback (the user asked for its removal). If there is no cache and Gemini fails, show a clear "recommendation service is down, come back later" error with a "see all local roasters" button.

## Limits & Product Rules
- Allowed cities only: Los Angeles, San Francisco, New York City (`lib/allowed-cities.ts`, `lib/available-cities.ts`). The city picker is a dropdown of only these; NYC appears as a single option.
- 10 matches per IP per day (`lib/match-limit.ts`), and only counted when the city+survey combo is not already cached. Unlimited locally and for IPs in the Railway variable `UNLIMITED_IPS` (comma-separated; the owner's IP is kept there, not in code).
- Never show roasters/bags from a previously chosen city. Show a friendly loading message until the right city's results are ready.

## Caching (`lib/swr-cache.ts`, `lib/match-cache.ts`)
- File-based stale-while-revalidate cache under `CACHE_DIR` (default `.cache/`). Fresh for 30 days, stale-but-served up to 60 days.
- Cached pieces: map shops per city, catalog bags per city, Gemini city-50 list, and the full match result per city+profile. Fresh user runs also get cached.
- Bump `MATCH_CACHE_VERSION` / `CLIENT_CACHE_EPOCH` in `lib/cache-version.ts` when the cached data shape changes.
- Monthly precompute (`lib/precompute.ts`): city inventory (shops and bags) for every allowed city, plus the top 50% most likely survey combos (`LIKELY_PROFILE_COVERAGE` in `lib/likely-profiles.ts`). This was reduced from 75% for cost. The refresh never deletes saved data first: it overwrites only after a successful reload, so a Gemini outage keeps the old results.
- Work starts during the quiz (`/api/prefetch`) so matching is faster.

## Analytics
- GA4 is loaded at runtime via `/api/ga-id` (`app/google-analytics.tsx`, `app/ga-pageviews.tsx`). Watch out for double-counted page views.
- Custom events are in `lib/analytics.ts` (begin_explore, city_selected, quiz_choice, match_started, taste_viewed, picks_viewed, roaster_click, show_more_bags, match_error, ...). City pages pass their own `city` so events are right for visitors from search, who have no saved city.
- The Google Ads conversion `conversion_event_outbound_click` fires on picks-page buy and roaster buttons, with delayed navigation.

## Design & UI Aesthetics
- Vibe: simple, clean, authentic, playful, approachable. Warm specialty coffee shop aesthetic. Lowercase, casual copy ("ur", "n", "plz").
- Fonts: Fredoka (headings) and Nunito (body).
- Color palette: earthy tones (warm cream backgrounds `#FAF7F2`, rich espresso accents `#2C1810`, muted terracotta, sage). Primary buttons are dark brown, secondary buttons light brown or beige.
- Components: rounded corners, soft borders, clean card grids, pill badges for flavor notes. Avoid harsh neon colors or generic cold dark modes.
- Bunny illustrations are in `public/bunny-*.png` and look hand-drawn in pencil. Keep page bunnies consistent in size across pages.

## Architecture & Code Standards
- Next.js App Router (TypeScript, Tailwind CSS). Read `node_modules/next/dist/docs/` before using unfamiliar Next APIs (see AGENTS.md).
- API routes in `app/api/` handle all external calls (Gemini, Photon/Overpass, Shopify). Use client components only where state is required (`"use client"`).
- Strict type safety: shared interfaces go in `lib/types.ts`.
- Server env reads go through `serverEnv()` in `lib/server-env.ts` (it reads live `process.env` at runtime on Railway). Never expose `GEMINI_API_KEY` or `CRON_SECRET` to client bundles. Only `NEXT_PUBLIC_*` values may reach the browser.
- User-facing errors go through `lib/public-error.ts`. Debug logging goes through `lib/match-debug.ts`.

## Working With the Owner
- The owner is not a professional developer. Explain things in plain, beginner-friendly language, with step-by-step instructions for dashboards (Railway, GitHub, Cloudflare, Google Analytics/Ads).
- When a request says "do not code" or "explain", only explain. Do not edit files.
- Ask before committing or pushing: a push to `main` deploys to the live site.
