<img src="assets/icon.svg" width="64" height="64" alt="Allegedly icon">

# Allegedly

**Drop two handles. Show the receipts.**

Allegedly turns two public GitHub profiles into a stateless, five-round arcade showdown over **Contributions** (30 pts), **Streaks & Consistency** (25 pts), **Collaboration** (20 pts), **Project Reach** (15 pts), and **Account Age** (10 pts), paired with **Most Used Languages**, **GitHub Stats**, and **53-Week Contribution Heatmaps** (including anonymized private activity when visible on the user's public GitHub profile).

## Stack

- **Framework:** Next.js App Router, React, TypeScript, Tailwind CSS
- **UI & Effects:** shadcn/ui (Radix), Motion for React (`motion/react`), Magic UI (`NumberTicker`, `Confetti`)
- **Data:** GitHub GraphQL API (`https://api.github.com/graphql`) via Next.js server route (`GET /api/battle`)
- **Tests:** Vitest (pure handle normalization, scoring, and mocked GitHub adapter/route tests)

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

Open `http://localhost:3000`, enter two GitHub handles, `@handle` values, or `https://github.com/<handle>` profile URLs, and select **Battle**.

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

1. Import the repository into Vercel with `pnpm` detected automatically.
2. Add the server-only environment variable `GITHUB_TOKEN` in **Project Settings → Environment Variables** (Production, Preview, and Development as needed). Never expose this token with a `NEXT_PUBLIC_` prefix.
3. Successful `GET /api/battle` responses return `Cache-Control: public, max-age=0, s-maxage=300` (5-minute edge cache), while errors return `Cache-Control: no-store`.

## Live GitHub Smoke Test

Verified on **2026-11-30** against the production `pnpm build` / `pnpm start` server using an ephemeral GitHub token (never committed or persisted):

- `GET /` → `HTTP 200`
- `GET /battle?left=octocat&right=torvalds` → `HTTP 200`
- `GET /api/battle?left=octocat&right=torvalds` → `HTTP 200 OK`, `Cache-Control: public, max-age=0, s-maxage=300`, 90-day UTC window, both fighters scored (`@octocat` `20.0`, `@torvalds` `62.0`), verdict `@torvalds won by 42.0 points. Their biggest edge was Activity (+40.0).`
- `GET /api/battle?left=octocat&right=no-such-user-allegedly-99999` → `HTTP 404 Not Found`, `Cache-Control: no-store`, `{ code: "PROFILE_NOT_FOUND", side: "right" }`
- `GET /api/battle?left=octocat&right=OCTOCAT` → `HTTP 400 Bad Request`, `Cache-Control: no-store`, `{ code: "INVALID_INPUT", side: "both" }`
