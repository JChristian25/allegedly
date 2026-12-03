<div align="center">
  <img src="assets/icon.svg" width="72" height="72" alt="Allegedly icon" />
  <h1>Allegedly</h1>
  <p><strong>Drop two handles. Show the receipts.</strong></p>
  <p>
    Stateless 5-round GitHub arcade battles + shareable 9:16 <strong>Allegedly-wrapped</strong> career cards.
  </p>

  <p>
    <a href="https://allegedly-zeta.vercel.app"><strong>Try Live App</strong></a> ·
    <a href="https://allegedly-zeta.vercel.app/wrapped"><strong>Generate Your Wrapped</strong></a> ·
    <a href="https://github.com/JChristian25/allegedly/stargazers"><strong>Star This Repo</strong></a>
  </p>

  <p>
    <a href="https://github.com/JChristian25/allegedly/stargazers">
      <img src="https://img.shields.io/github/stars/JChristian25/allegedly?style=for-the-badge&color=a3e635&labelColor=11141c" alt="GitHub stars" />
    </a>
    <a href="https://allegedly-zeta.vercel.app">
      <img src="https://img.shields.io/badge/Live-allegedly--zeta.vercel.app-eef0f5?style=for-the-badge&labelColor=11141c" alt="Live deployment" />
    </a>
    <img src="https://img.shields.io/badge/Next.js-16-eef0f5?style=for-the-badge&logo=next.js&logoColor=white&labelColor=11141c" alt="Next.js 16" />
  </p>
</div>

> **Enjoying Allegedly?**
> If you battle your friends or share an **Allegedly-wrapped** card, please **[star the repository on GitHub](https://github.com/JChristian25/allegedly)** — it helps more developers find the project!

---

## What It Does

**Allegedly** turns public GitHub activity into two instant, guest-only experiences (no sign-in required):

### 1. 1v1 GitHub Battle Arena (`/`, `/battle`)

Pit two GitHub profiles against each other in a five-round arcade showdown scored across **Contributions**, **Streaks & Consistency**, **Collaboration**, **Project Reach**, and **Account Age**:

- **3 Battle Rule Modes:**
  - `Standard` (`30 / 25 / 20 / 15 / 10` pts)
  - `Grind Mode` (`45 / 35 / 10 / 5 / 5` pts)
  - `OSS Legend` (`15 / 10 / 30 / 30 / 15` pts)
- **2D Fighting Showdown:** Animated HP bars with crimson damage trail, `HACK!` / `SLASH!` / `SMACK!` / `STAR CRIT!` / `OG SMACK!` impact stamps, combo counters, `FLAWLESS!` / `K.O.!` finishers, Web Audio retro SFX, and keyboard controls (`Space` Pause, `←`/`→` Step, `M` Mute SFX, `Esc` Skip).
- **Receipts & Analytics:** Fighter Archetypes (*GitHub Boss*, *Streak Demon*, *Polyglot Architect*, *PR Machine*, *Star Magnet*, *Open Source OG*, *Commit Crusher*, *Ghost Account*), 5-axis SVG Radar Chart, Most Used Languages stacked bar, and 53-week contribution heatmaps (including anonymized private counts via `.contribs` when visible on profile).
- **Quick Matchups & Share Previews:** `Swap corners`, Quick Matchups, `localStorage` Recent Battles, and dynamic `/api/og` PNG cards for social previews.

### 2. Allegedly-wrapped (`/wrapped`)

Turn a single GitHub handle into **two shareable 9:16 summary cards** with animated GSAP playback:

- **Card 1 · Overview:** Identity header, annual contribution hero with 12-month bar chart, longest streak, weekend cadence persona (*Weekend coder* / *Weekday grinder* / *All-week shipper*), single peak day, and full 53×7 heatmap.
- **Card 2 · Career & Stack:** `On GitHub Since` hero with multi-year commit timeline (up to 10 years, lifetime total, and YoY delta), expanded Top 5 Languages breakdown, and Stars / Repos / Peak Year strip.
- **4 Bright-Muted Matte Themes:** `Pistachio`, `Alabaster`, `Allegedly`, and `Sorbet`.
- **Export Ready:** Download `1080×1920` PNG cards or record `720×1280` MP4 animated replays directly in the browser.

### 3. Live Community Counters (`/api/stats`)

Tracks global **Visits**, **Battles fought**, and **Profiles wrapped** in real time on the homepage, plus live repository stars from GitHub.

- Works zero-config out of the box, and automatically upgrades to **Vercel KV / Upstash Redis** when `KV_REST_API_URL` + `KV_REST_API_TOKEN` (or `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN`) are configured.

---

## Tech Stack

- **Framework:** Next.js 16 App Router, React 19, TypeScript, Tailwind CSS v4
- **UI & Motion:** shadcn/ui (Radix), Lucide icons, Motion (`motion/react`), GSAP (`gsap`), Canvas Confetti
- **Data:** GitHub GraphQL & REST APIs (`GITHUB_TOKEN` server-side only)
- **Testing:** Vitest (unit & integration tests across handles, scoring, archetypes, GitHub adapter, telemetry, stats, and Wrapped)

---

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

Open `http://localhost:3000` to launch a 1v1 battle, or `http://localhost:3000/wrapped` for Allegedly-wrapped.

---

## Scripts

```bash
pnpm dev        # Start Next.js development server
pnpm build      # Create production build
pnpm start      # Start production server
pnpm typecheck  # Run TypeScript check (tsc --noEmit)
pnpm lint       # Run ESLint
pnpm test       # Run Vitest unit and integration tests (no network required)
```

---

## Vercel Deployment

1. Import the repository into Vercel (`pnpm` is detected automatically).
2. Add the server-only environment variable `GITHUB_TOKEN` in **Project Settings → Environment Variables**. Never expose it with a `NEXT_PUBLIC_` prefix.
3. Optional environment variables:
   - `NEXT_PUBLIC_APP_URL` for canonical OpenGraph URLs on a custom domain (`VERCEL_PROJECT_PRODUCTION_URL` / `VERCEL_URL` are supported automatically).
   - `KV_REST_API_URL` + `KV_REST_API_TOKEN` (or `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN`) to back `/api/stats` with Redis instead of the default zero-config counter store.
   - `STATS_NAMESPACE` to isolate counter keys per environment.
4. Successful `GET /api/battle` and `GET /api/og` responses return `Cache-Control: public, max-age=0, s-maxage=300, stale-while-revalidate=600`, while errors and `/api/stats` return `Cache-Control: no-store`.

---

## Support the Project

If Allegedly helped you settle a GitHub debate or create a Wrapped card worth sharing:

- **[⭐ Star JChristian25/allegedly on GitHub](https://github.com/JChristian25/allegedly)**
- Share your battle link or Wrapped card and tag your friends to a rematch!
