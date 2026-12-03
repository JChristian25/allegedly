<img src="assets/icon.svg" width="64" height="64" alt="Allegedly icon">

# Allegedly

**Drop two handles. Show the receipts.**

Allegedly turns two public GitHub profiles into a stateless, five-round arcade fighting showdown over **Contributions**, **Streaks & Consistency**, **Collaboration**, **Project Reach**, and **Account Age**, paired with **Fighter Archetypes**, a **5-Axis Stat Radar Chart**, **Most Used Languages**, **53-Week Contribution Heatmaps**, and **Dynamic OpenGraph Share Cards**.

## Features

- **3 Battle Modes:** `Standard` (`30 / 25 / 20 / 15 / 10`), `Grind Mode` (`45 / 35 / 10 / 5 / 5`), and `OSS Legend` (`15 / 10 / 30 / 30 / 15`).
- **2D Fighting Showdown:** HP bars with crimson damage trail, **`HACK!` / `SLASH!` / `SMACK!` / `STAR CRIT!` / `OG SMACK!`** impacts, combo counters, **`FLAWLESS!` / `K.O.!`** finishers, Web Audio retro SFX, and keyboard controls (`Space` Pause, `←`/`→` Step, `M` SFX, `Esc` Skip).
- **Analytics & Receipts:** Fighter Archetype titles (*GitHub Boss*, *Streak Demon*, *Polyglot Architect*, *PR Machine*, *Star Magnet*, *Open Source OG*, *Commit Crusher*), 5-axis SVG Radar Chart, Most Used Languages stacked bar, and 53-week contribution heatmaps (including anonymized private counts via `.contribs` when public on profile).
- **Player Select & History:** `Swap P1 ↔ P2`, Quick Picks, `localStorage` Recent Battles, and dynamic `/api/og` PNG share previews for social links.

## Local Setup

### 1. Install dependencies

```bash
pnpm install
```

### 2. Configure `GITHUB_TOKEN`

Copy `.env.example` to `.env.local`:

```bash
cp .env.example .env.local
```

Create a **fine-grained personal access token** on GitHub with **public read access only** (no private repository or organization permissions) and set it in `.env.local`:

```env
GITHUB_TOKEN=your_fine_grained_public_read_token
```

### 3. Run locally

```bash
pnpm dev
```

Open `http://localhost:3000`, pick two GitHub handles, `@handle` values, or `https://github.com/<handle>` profile URLs, choose a battle mode, and hit **BATTLE**.

## Scripts

```bash
pnpm dev        # Start Next.js development server
pnpm build      # Create production build
pnpm start      # Start production server
pnpm typecheck  # Run TypeScript check (tsc --noEmit)
pnpm lint       # Run ESLint
pnpm test       # Run Vitest unit and integration tests (no network required)
```

## Vercel Deployment

1. Import the repository into Vercel (`pnpm` is detected automatically).
2. Add the server-only environment variable `GITHUB_TOKEN` in **Project Settings → Environment Variables**. Never expose it with a `NEXT_PUBLIC_` prefix.
3. Optional: set `NEXT_PUBLIC_APP_URL` if deploying to a custom domain so `metadataBase` resolves canonical OpenGraph share URLs cleanly (`VERCEL_PROJECT_PRODUCTION_URL` / `VERCEL_URL` are supported automatically).
4. Successful `GET /api/battle` and `GET /api/og` responses return `Cache-Control: public, max-age=0, s-maxage=300, stale-while-revalidate=600`, while errors return `Cache-Control: no-store`.
