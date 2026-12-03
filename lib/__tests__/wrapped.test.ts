import { describe, expect, it } from "vitest"
import { summaryScreens, themes } from "@/app/wrapped/artwork"
import {
  fetchAvatarDataUrl,
  fetchWrappedProfile,
} from "@/app/wrapped/github"
import { makeDemoStory, makeStory } from "@/app/wrapped/story"

const day = (date: string, contributionCount: number) => ({
  date,
  contributionCount,
  contributionLevel: "NONE" as const,
})

describe("makeStory", () => {
  it("computes UTC year stats, peak day, weekend cadence, top 5 languages, career timeline, and tenure", () => {
    // 2026-01-01 Thu, 2026-01-02 Fri, 2026-03-14 Sat, 2026-03-15 Sun
    const days = [
      day("2025-12-31", 100),
      day("2026-01-01", 2),
      day("2026-01-02", 1),
      day("2026-03-14", 500),
      day("2026-03-15", 300),
    ]
    const story = makeStory("octo", 2026, days, {
      createdAt: "2018-05-14T00:00:00Z",
      now: new Date("2026-12-04T00:00:00Z"),
      stars: 42,
      publicRepos: 18,
      languages: [
        { name: "TypeScript", bytes: 500, color: "#3178c6" },
        { name: "Python", bytes: 250 },
        { name: "CSS", bytes: 120 },
        { name: "Rust", bytes: 80 },
        { name: "Shell", bytes: 50 },
        { name: "HTML", bytes: 10 },
      ],
      yearlyTotals: [
        { year: 2024, total: 400 },
        { year: 2025, total: 500 },
        { year: 2026, total: 700 },
      ],
    })

    expect(story).not.toBeNull()
    expect(story).toMatchObject({
      total: 803,
      streak: 2,
      active: 4,
      dailyAverage: 200.8,
      peakDay: { count: 500, date: "2026-03-14", label: "Mar 14" },
      weekendPct: 100,
      cadencePersona: "Weekend coder",
      offset: 4,
      yearOffset: 4,
      stars: 42,
      publicRepos: 18,
      careerTotal: 1703,
      peakYear: { year: 2026, total: 803 },
      yoyDeltaPct: 61,
      rankBadge: "Top 5%",
      archetype: "Commit Crusher",
      bestMonth: { name: "March", short: "Mar", count: 800, index: 2 },
      bestDay: { short: "Sat", full: "Saturday", count: 500, weekday: 6 },
      joined: {
        joinedYear: 2018,
        monthYear: "May 2018",
        fullDate: "May 14, 2018",
        years: 8,
      },
    })
    expect(story?.yearGrid).toHaveLength(365)
    expect(story?.months).toEqual([3, 0, 800, 0, 0, 0, 0, 0, 0, 0, 0, 0])
    expect(story?.languages).toHaveLength(5)
    expect(story?.languages.reduce((sum, l) => sum + l.percent, 0)).toBe(100)
    expect(story?.languages.map((l) => l.name)).toEqual([
      "TypeScript",
      "Python",
      "CSS",
      "Rust",
      "Shell",
    ])
  })

  it("handles quiet years and missing metadata gracefully", () => {
    expect(makeStory("octo", 2026, [])).toBeNull()
    expect(makeStory("octo", 2026, [day("2026-01-01", 0)])).toMatchObject({
      total: 0,
      streak: 0,
      active: 0,
      dailyAverage: 0,
      peakDay: { count: 0, date: null, label: "—" },
      weekendPct: 0,
      cadencePersona: "Stealth mode",
      stars: 0,
      publicRepos: 0,
      languages: [],
      yearlyTotals: [],
      careerTotal: 0,
      peakYear: { year: 2026, total: 0 },
      yoyDeltaPct: null,
      rankBadge: "Lurker",
      archetype: "Ghost Account",
      joined: null,
    })
  })

  it("builds a rich coherent demo story with Streak Master and 5 languages", () => {
    const demo = makeDemoStory(2026)
    expect(demo.handle).toBe("demo")
    expect(demo.streak).toBe(38)
    expect(demo.archetype).toBe("Streak Master")
    expect(demo.archetype.toLowerCase()).not.toContain("demon")
    expect(demo.bestMonth.name).toBe("November")
    expect(demo.bestDay.short).toBe("Sat")
    expect(demo.peakDay.count).toBe(42)
    expect(demo.publicRepos).toBe(18)
    expect(demo.joined?.monthYear).toBe("May 2018")
    expect(demo.yearlyTotals.length).toBeGreaterThanOrEqual(8)
    expect(demo.languages).toHaveLength(5)
    expect(demo.languages.reduce((s, l) => s + l.percent, 0)).toBe(100)
  })
})

describe("themes and screens", () => {
  it("defines 2 summary screens and 4 bright-muted palettes", () => {
    expect(summaryScreens.map((s) => s.id)).toEqual(["overview", "career"])
    expect(themes.map((t) => t.name)).toEqual([
      "Pistachio",
      "Alabaster",
      "Allegedly",
      "Sorbet",
    ])
    for (const theme of themes) {
      expect(theme.bg).toMatch(/^#[0-9a-f]{6}$/i)
      expect(theme.panelBg).toMatch(/^#[0-9a-f]{6}$/i)
      expect(theme.timelineBg).toMatch(/^#[0-9a-f]{6}$/i)
      expect(theme.contribBg).toMatch(/^#[0-9a-f]{6}$/i)
      expect(theme.streakBg).toMatch(/^#[0-9a-f]{6}$/i)
      expect(theme.dayBg).toMatch(/^#[0-9a-f]{6}$/i)
      expect(theme.peakBg).toMatch(/^#[0-9a-f]{6}$/i)
      expect(theme.langSwatches).toHaveLength(5)
      expect(theme.heat).toHaveLength(5)
      expect(theme.swatchDots).toHaveLength(4)
    }
  })
})

describe("fetchWrappedProfile", () => {
  it("fetches GraphQL profile, multi-year timeline, .contribs enrichment, and GitHub avatar", async () => {
    const pngBytes = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])
    const mockFetch: typeof fetch = async (input, init) => {
      const url = typeof input === "string" ? input : input.toString()
      if (url === "https://api.github.com/graphql") {
        const body = typeof init?.body === "string" ? init.body : ""
        if (body.includes("WrappedTimeline")) {
          return new Response(
            JSON.stringify({
              data: {
                user: {
                  y2024: { contributionCalendar: { totalContributions: 210 } },
                  y2025: { contributionCalendar: { totalContributions: 320 } },
                  y2026: { contributionCalendar: { totalContributions: 2 } },
                },
              },
            }),
            { status: 200, headers: { "Content-Type": "application/json" } }
          )
        }
        return new Response(
          JSON.stringify({
            data: {
              user: {
                login: "JChristian25",
                name: "Christian",
                avatarUrl: "https://avatars.githubusercontent.com/u/123?v=4",
                createdAt: "2024-02-10T12:00:00Z",
                contributionsCollection: {
                  contributionCalendar: {
                    weeks: [
                      {
                        contributionDays: [
                          {
                            date: "2026-01-01",
                            contributionCount: 2,
                            contributionLevel: "FIRST_QUARTILE",
                          },
                        ],
                      },
                    ],
                  },
                },
                repositories: {
                  totalCount: 14,
                  nodes: [
                    {
                      stargazerCount: 6,
                      languages: {
                        edges: [
                          {
                            size: 5100,
                            node: { name: "JavaScript", color: "#f1e05a" },
                          },
                          {
                            size: 3400,
                            node: { name: "Python", color: "#3572A5" },
                          },
                        ],
                      },
                    },
                  ],
                },
              },
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      }
      if (url === "https://github.com/jchristian25.contribs") {
        return new Response(
          JSON.stringify({
            total_contributions: 15,
            private_contributions_included: true,
            weeks: [
              {
                first_day: "2026-01-01",
                contribution_days: [{ weekday: 4, count: 15, level: 4 }],
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      }
      if (url.startsWith("https://avatars.githubusercontent.com/")) {
        return new Response(pngBytes, {
          status: 200,
          headers: { "Content-Type": "image/png" },
        })
      }
      return new Response("Not Found", { status: 404 })
    }

    const result = await fetchWrappedProfile("jchristian25", 2026, {
      token: "test-token",
      fetchFn: mockFetch,
      now: new Date("2026-12-04T00:00:00Z"),
    })

    expect(result).not.toBeNull()
    expect(result?.handle).toBe("JChristian25")
    expect(result?.publicRepos).toBe(14)
    expect(result?.stars).toBe(6)
    expect(result?.yearlyTotals).toEqual([
      { year: 2024, total: 210 },
      { year: 2025, total: 320 },
      { year: 2026, total: 2 },
    ])
    expect(result?.days).toEqual([
      {
        date: "2026-01-01",
        contributionCount: 15,
        contributionLevel: "FOURTH_QUARTILE",
      },
    ])
    expect(result?.avatarDataUrl).toBe(
      `data:image/png;base64,${Buffer.from(pngBytes).toString("base64")}`
    )
  })

  it("falls back to public REST + .contribs when no token is provided", async () => {
    const mockFetch: typeof fetch = async (input) => {
      const url = typeof input === "string" ? input : input.toString()
      if (url === "https://github.com/octo.contribs") {
        return new Response(
          JSON.stringify({
            total_contributions: 10,
            private_contributions_included: false,
            weeks: [
              {
                first_day: "2026-01-01",
                contribution_days: [{ weekday: 4, count: 10, level: 3 }],
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      }
      if (url === "https://api.github.com/users/octo") {
        return new Response(
          JSON.stringify({
            login: "OctoCat",
            name: "Octo",
            avatar_url: "https://avatars.githubusercontent.com/u/1?v=4",
            created_at: "2018-04-01T00:00:00Z",
            public_repos: 11,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      }
      if (url.startsWith("https://api.github.com/users/octo/repos")) {
        return new Response(
          JSON.stringify([
            {
              fork: false,
              stargazers_count: 12,
              language: "TypeScript",
              size: 400,
            },
            { fork: true, stargazers_count: 999, language: "Ruby", size: 800 },
            { fork: false, stargazers_count: 3, language: "CSS", size: 100 },
          ]),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      }
      return new Response("bad", { status: 404 })
    }

    const result = await fetchWrappedProfile("octo", 2026, {
      token: "",
      fetchFn: mockFetch,
    })

    expect(result).toMatchObject({
      handle: "OctoCat",
      createdAt: "2018-04-01T00:00:00Z",
      stars: 15,
      publicRepos: 11,
      yearlyTotals: [],
      avatarDataUrl: null,
    })
  })

  it("rejects non-GitHub and non-image avatar URLs safely", async () => {
    const mockFetch: typeof fetch = async () =>
      new Response("<html>not an image</html>", {
        status: 200,
        headers: { "Content-Type": "text/html" },
      })

    expect(
      await fetchAvatarDataUrl("https://evil.example.com/avatar.png", mockFetch)
    ).toBeNull()
    expect(
      await fetchAvatarDataUrl(
        "http://avatars.githubusercontent.com/u/1",
        mockFetch
      )
    ).toBeNull()
    expect(
      await fetchAvatarDataUrl(
        "https://avatars.githubusercontent.com/u/1",
        mockFetch
      )
    ).toBeNull()
  })
})
