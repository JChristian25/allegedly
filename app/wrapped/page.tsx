import Link from "next/link"
import { ArrowRight, Swords } from "lucide-react"
import { normalizeGitHubHandle } from "@/lib/handles"
import { fetchWrappedProfile } from "./github"
import { makeDemoStory, makeStory } from "./story"
import { Player } from "./player"
import s from "./wrapped.module.css"

export const metadata = {
  title: "Allegedly-wrapped — Your GitHub year & career timeline",
  description:
    "Turn your GitHub history into two shareable Allegedly-wrapped cards: your 2026 output, streaks, weekend rhythm, multi-year career timeline since you joined, and expanded language stack.",
}

const SAMPLE_HANDLES = ["torvalds", "gaearon", "sindresorhus"] as const

export default async function Wrapped({
  searchParams,
}: {
  searchParams: Promise<{
    user?: string | string[]
    handle?: string
    preview?: string
  }>
}) {
  const { user, handle, preview } = await searchParams
  const input = normalizeGitHubHandle(typeof user === "string" ? user : "")
  const year = new Date().getUTCFullYear()

  const profile = input.ok
    ? await fetchWrappedProfile(input.handle, year)
    : null

  const story =
    input.ok && profile
      ? makeStory(profile.handle, year, profile.days, profile)
      : null

  const error =
    user !== undefined && !story
      ? input.ok
        ? "That GitHub profile couldn’t load. Check the handle and try again."
        : input.error
      : ""

  const demoStory = makeDemoStory(year)

  if (story || preview === "demo") {
    const activeStory = story ?? demoStory
    return (
      <main className={s.stage}>
        <Player
          key={activeStory.handle}
          story={activeStory}
          demo={!story}
          dedicated
        />
      </main>
    )
  }

  return (
    <main className={s.shell}>
      <nav>
        <Link href="/" className={s.navBrand}>
          Allegedly-wrapped
        </Link>
        <div className={s.navRight}>
          <Link href="/" className={s.navLink}>
            <Swords size={13} strokeWidth={1.75} aria-hidden="true" />
            <span>Battle arena</span>
          </Link>
          <span className={s.yearPill}>{year}</span>
        </div>
      </nav>

      <div className={s.layout}>
        <section className={s.copy}>
          <h1>
            Allegedly
            <br />
            <em>wrapped.</em>
          </h1>
          <p className={s.intro}>
            Two shareable cards from one handle — your {year} contributions,
            streak, and peak day on Card 1, plus your multi-year GitHub timeline
            since you started and expanded language stack on Card 2.
          </p>

          <div className={s.formCard}>
            <form action="/wrapped">
              <label htmlFor="user">GitHub username</label>
              <div className={s.entry}>
                <span>@</span>
                <input
                  id="user"
                  name="user"
                  required
                  defaultValue={
                    typeof user === "string"
                      ? user
                      : typeof handle === "string"
                        ? handle
                        : ""
                  }
                  autoCapitalize="none"
                  autoCorrect="off"
                  placeholder="JChristian25"
                />
                <button type="submit" className={s.primaryBtn}>
                  <span>Generate</span>
                  <ArrowRight size={15} strokeWidth={2} aria-hidden="true" />
                </button>
              </div>
            </form>

            {error && (
              <p className={s.alert} role="alert">
                {error}
              </p>
            )}

            <div className={s.quickRow}>
              <span>Try:</span>
              {SAMPLE_HANDLES.map((sample) => (
                <Link
                  key={sample}
                  href={`/wrapped?user=${sample}`}
                  className={s.quickPill}
                >
                  @{sample}
                </Link>
              ))}
            </div>
          </div>

          <div className={s.capStrip} aria-label="Included card highlights">
            <span>2 Summary Cards</span>
            <span>Career Timeline</span>
            <span>Top 5 Languages</span>
            <span>Peak Day & Cadence</span>
          </div>
        </section>

        <Player key="demo" story={demoStory} demo />
      </div>
    </main>
  )
}
