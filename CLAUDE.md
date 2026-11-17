# CLAUDE.md

## Project Overview
Local coffee roaster matchmaker app built with Next.js (App Router), Tailwind CSS, TypeScript, and Gemini API.

## Design & UI Aesthetics
- Vibe: Simple, clean, authentic, playful, approachable. Warm specialty coffee shop aesthetic.
- Color Palette: Earthy tones (warm cream backgrounds `#FAF7F2`, rich espresso accents `#2C1810`, muted terracotta, sage).
- Components: Rounded corners, soft borders, clean card grids, pill badges for flavor notes. Avoid harsh neon colors or generic cold dark modes.

## Architecture & Code Standards
- Next.js App Router (TypeScript, Tailwind CSS).
- Server Actions / API Routes in `app/api/` for external calls. Client components only where state is required (`"use client"`).
- Strict Type Safety: Define shared interfaces in `lib/types.ts`.
- Environment Variables: Keep keys strictly in `.env.local`. Never leak keys to client bundles.
- `CACHE_DIR`: optional absolute path for on-disk caches. Defaults to `.cache` in the app directory. On Railway, mount a persistent volume (e.g. `/data`) and set `CACHE_DIR=/data` so monthly precompute survives deploys.
- `CRON_SECRET`: shared secret for `/api/precompute`. The GitHub Action `Monthly cache precompute` needs repo secrets `PRECOMPUTE_URL` (full `/api/precompute` URL) and `CRON_SECRET`.

## Key Commands
- Dev Server: `npm run dev`
- Build: `npm run build`
- Lint: `npm run lint`