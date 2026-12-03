import { computeAccountAge, computeContributionStats } from "@/lib/telemetry"
import type { ContributionDay } from "@/lib/types"
import type { WrappedLanguageInput, YearlyTotal } from "./github"

const DAY_MS = 86_400_000

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const

const MONTH_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const

const WEEKDAY_SHORT = [
  "Sun",
  "Mon",
  "Tue",
  "Wed",
  "Thu",
  "Fri",
  "Sat",
] as const

const WEEKDAY_FULL = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const

export const GITHUB_LANG_COLORS: Record<string, string> = {
  TypeScript: "#3178c6",
  JavaScript: "#f1e05a",
  Python: "#3572A5",
  CSS: "#563d7c",
  HTML: "#e34c26",
  Rust: "#dea584",
  Go: "#00ADD8",
  Java: "#b07219",
  "C++": "#f34b7d",
  C: "#555555",
  "C#": "#178600",
  Ruby: "#701516",
  PHP: "#4F5D95",
  Swift: "#F05138",
  Kotlin: "#A97BFF",
  Astro: "#ff5a03",
  Vue: "#41b883",
  Svelte: "#ff3e00",
  Shell: "#89e051",
  Dart: "#00B4AB",
  SCSS: "#c6538c",
  MDX: "#fcb32c",
}

const DEFAULT_LANG_COLOR = "#949cb0"

export interface WrappedExtras {
  avatarDataUrl?: string | null
  createdAt?: string | null
  stars?: number
  publicRepos?: number
  languages?: WrappedLanguageInput[]
  yearlyTotals?: YearlyTotal[]
  now?: Date
}

export interface LanguageSlice {
  name: string
  percent: number
  color: string
}

export interface JoinedInfo {
  createdAt: string
  joinedYear: number
  monthYear: string
  fullDate: string
  years: number
  months: number
  totalDays: number
  ageLabel: string
  tenurePill: string
}

export interface PeakDaySummary {
  count: number
  date: string | null
  label: string
}

function isLeapYear(year: number) {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0
}

function resolveLangColor(name: string, rawColor?: string | null): string {
  const trimmed = rawColor?.trim()
  if (trimmed && /^#[0-9a-f]{3,8}$/i.test(trimmed)) return trimmed
  return GITHUB_LANG_COLORS[name] ?? DEFAULT_LANG_COLOR
}

function normalizeTopLanguages(
  input: WrappedLanguageInput[] | undefined
): LanguageSlice[] {
  if (!input?.length) return []
  const totals = new Map<string, { bytes: number; color: string | null }>()
  for (const item of input) {
    const name = item.name.trim()
    if (!name || !Number.isFinite(item.bytes) || item.bytes <= 0) continue
    const prev = totals.get(name)
    totals.set(name, {
      bytes: (prev?.bytes ?? 0) + item.bytes,
      color: prev?.color ?? item.color ?? null,
    })
  }
  const top5 = Array.from(totals.entries())
    .sort((a, b) => b[1].bytes - a[1].bytes || a[0].localeCompare(b[0]))
    .slice(0, 5)

  if (!top5.length) return []
  const sumBytes = top5.reduce((sum, [, entry]) => sum + entry.bytes, 0)
  if (sumBytes <= 0) return []

  const buckets = top5.map(([name, entry], idx) => {
    const exact = (entry.bytes / sumBytes) * 100
    const floor = Math.floor(exact)
    return {
      name,
      color: resolveLangColor(name, entry.color),
      floor,
      remainder: exact - floor,
      idx,
    }
  })
  const remainderCount = 100 - buckets.reduce((sum, b) => sum + b.floor, 0)
  const sortedRemainders = [...buckets].sort(
    (a, b) => b.remainder - a.remainder || a.idx - b.idx
  )
  for (let i = 0; i < remainderCount; i++) {
    sortedRemainders[i % sortedRemainders.length].floor += 1
  }

  return buckets.map(({ name, floor, color }) => ({
    name,
    percent: floor,
    color,
  }))
}

function resolveRankBadge(total: number): string {
  if (total >= 2000) return "Top 1%"
  if (total >= 750) return "Top 5%"
  if (total >= 400) return "Top 10%"
  if (total >= 150) return "Top 25%"
  if (total >= 40) return "Top 50%"
  if (total > 0) return "Active"
  return "Lurker"
}

function resolveArchetype(params: {
  total: number
  streak: number
  stars: number
  joined: JoinedInfo | null
  languages: LanguageSlice[]
}): string {
  const { total, streak, stars, joined, languages } = params
  if (total >= 2500 || (total >= 1500 && streak >= 60)) return "GitHub Boss"
  if (streak >= 30) return "Streak Master"
  if (total >= 750) return "Commit Crusher"
  if (stars >= 50) return "Star Magnet"
  if ((joined?.years ?? 0) >= 5 && total > 0) return "Open Source OG"
  if (languages.length >= 4 && (languages[0]?.percent ?? 100) < 55) {
    return "Polyglot Architect"
  }
  if (total >= 150 || streak >= 10) return "Code Grinder"
  if (total > 0) return "Rising Challenger"
  return "Ghost Account"
}

function resolveJoinedInfo(
  createdAt: string | null | undefined,
  now?: Date
): JoinedInfo | null {
  if (!createdAt) return null
  const createdMs = Date.parse(createdAt)
  if (!Number.isFinite(createdMs)) return null

  const age = computeAccountAge(createdAt, now)
  const dt = new Date(createdMs)
  const joinedYear = dt.getUTCFullYear()
  const monthShort = MONTH_SHORT[dt.getUTCMonth()]
  const monthYear = `${monthShort} ${joinedYear}`
  const fullDate = `${monthShort} ${dt.getUTCDate()}, ${joinedYear}`
  const tenurePill = age.years >= 5 ? `${age.label} · OG` : age.label

  return {
    createdAt,
    joinedYear,
    monthYear,
    fullDate,
    years: age.years,
    months: age.months,
    totalDays: age.totalDays,
    ageLabel: age.label,
    tenurePill,
  }
}

function formatShortDate(isoDate: string | null): string {
  if (!isoDate) return "—"
  const ms = Date.parse(isoDate + "T00:00:00Z")
  if (!Number.isFinite(ms)) return isoDate
  const dt = new Date(ms)
  return `${MONTH_SHORT[dt.getUTCMonth()]} ${dt.getUTCDate()}`
}

function resolveCadencePersona(total: number, weekendPct: number): string {
  if (total === 0) return "Stealth mode"
  if (weekendPct >= 38) return "Weekend coder"
  if (weekendPct <= 18) return "Weekday grinder"
  return "All-week shipper"
}

function normalizeYearlyTotals(
  raw: YearlyTotal[] | undefined,
  currentYear: number,
  currentYearTotal: number
): YearlyTotal[] {
  if (!raw?.length) return []
  const map = new Map<number, number>()
  for (const item of raw) {
    if (
      Number.isInteger(item.year) &&
      item.year >= 2007 &&
      item.year <= currentYear &&
      Number.isFinite(item.total) &&
      item.total >= 0
    ) {
      map.set(item.year, Math.floor(item.total))
    }
  }
  const existingCurrent = map.get(currentYear) ?? 0
  map.set(currentYear, Math.max(existingCurrent, currentYearTotal))
  return Array.from(map.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([y, total]) => ({ year: y, total }))
}

export function makeStory(
  handle: string,
  year: number,
  calendar: ContributionDay[],
  extras?: WrappedExtras
) {
  const days = calendar
    .filter((d) => d.date.startsWith(year + "-"))
    .sort((a, b) => a.date.localeCompare(b.date))
  if (!days.length) return null

  const months = Array<number>(12).fill(0)
  const weekdayTotals = Array<number>(7).fill(0)
  const yearLen = isLeapYear(year) ? 366 : 365
  const yearGrid = Array<number>(yearLen).fill(0)
  const jan1Ms = Date.UTC(year, 0, 1)
  const yearOffset = new Date(jan1Ms).getUTCDay()

  for (const day of days) {
    const month = Number(day.date.slice(5, 7)) - 1
    if (month >= 0 && month < 12) months[month] += day.contributionCount

    const dayMs = Date.parse(day.date + "T00:00:00Z")
    if (Number.isFinite(dayMs)) {
      const weekday = new Date(dayMs).getUTCDay()
      weekdayTotals[weekday] += day.contributionCount
      const dayOfYear = Math.round((dayMs - jan1Ms) / DAY_MS)
      if (dayOfYear >= 0 && dayOfYear < yearLen) {
        yearGrid[dayOfYear] = day.contributionCount
      }
    }
  }

  const total = days.reduce((sum, d) => sum + d.contributionCount, 0)
  const denseDays: ContributionDay[] = yearGrid.map((contributionCount, i) => ({
    date: new Date(jan1Ms + i * DAY_MS).toISOString().slice(0, 10),
    contributionCount,
    contributionLevel: "NONE",
  }))
  const stats = computeContributionStats([{ contributionDays: denseDays }], total)
  const streak = stats.longestStreak.days
  const dailyAverage = Math.round((total / Math.max(1, days.length)) * 10) / 10

  const weekendTotal = weekdayTotals[0] + weekdayTotals[6]
  const weekendPct = total > 0 ? Math.round((weekendTotal / total) * 100) : 0
  const cadencePersona = resolveCadencePersona(total, weekendPct)

  const peakDay: PeakDaySummary =
    stats.peakDay.count > 0
      ? {
          count: stats.peakDay.count,
          date: stats.peakDay.date,
          label: formatShortDate(stats.peakDay.date),
        }
      : { count: 0, date: null, label: "—" }

  let bestMonth = { name: "None", short: "—", count: 0, index: -1 }
  if (total > 0) {
    let bestIdx = 0
    for (let i = 1; i < 12; i++) {
      if (months[i] > months[bestIdx]) bestIdx = i
    }
    bestMonth = {
      name: MONTH_NAMES[bestIdx],
      short: MONTH_SHORT[bestIdx],
      count: months[bestIdx],
      index: bestIdx,
    }
  }

  let bestDay = { short: "—", full: "None", count: 0, weekday: -1 }
  if (total > 0) {
    let bestWeekday = 0
    for (let i = 1; i < 7; i++) {
      if (weekdayTotals[i] > weekdayTotals[bestWeekday]) bestWeekday = i
    }
    bestDay = {
      short: WEEKDAY_SHORT[bestWeekday],
      full: WEEKDAY_FULL[bestWeekday],
      count: weekdayTotals[bestWeekday],
      weekday: bestWeekday,
    }
  }

  const stars =
    typeof extras?.stars === "number" && Number.isFinite(extras.stars)
      ? Math.max(0, Math.floor(extras.stars))
      : 0

  const publicRepos =
    typeof extras?.publicRepos === "number" &&
    Number.isFinite(extras.publicRepos)
      ? Math.max(0, Math.floor(extras.publicRepos))
      : 0

  const languages = normalizeTopLanguages(extras?.languages)
  const joined = resolveJoinedInfo(extras?.createdAt, extras?.now)
  const yearlyTotals = normalizeYearlyTotals(extras?.yearlyTotals, year, total)
  const careerTotal =
    yearlyTotals.length > 0
      ? yearlyTotals.reduce((sum, y) => sum + y.total, 0)
      : total

  const peakYear =
    yearlyTotals.length > 0
      ? yearlyTotals.reduce(
          (best, cur) => (cur.total > best.total ? cur : best),
          yearlyTotals[0]
        )
      : { year, total }

  const prevYearEntry = yearlyTotals.find((y) => y.year === year - 1)
  const currYearEntry = yearlyTotals.find((y) => y.year === year)
  const yoyDeltaPct =
    prevYearEntry && currYearEntry && prevYearEntry.total >= 10
      ? Math.round(
          ((currYearEntry.total - prevYearEntry.total) / prevYearEntry.total) *
            100
        )
      : null

  return {
    handle,
    year,
    avatarDataUrl: extras?.avatarDataUrl ?? null,
    total,
    active: stats.activeDays,
    dailyAverage,
    streak,
    peakDay,
    weekendPct,
    cadencePersona,
    months,
    counts: days.map((d) => d.contributionCount),
    offset: new Date(days[0].date + "T00:00:00Z").getUTCDay(),
    yearGrid,
    yearOffset,
    bestMonth,
    bestDay,
    stars,
    publicRepos,
    languages,
    yearlyTotals,
    careerTotal,
    peakYear,
    yoyDeltaPct,
    rankBadge: resolveRankBadge(total),
    archetype: resolveArchetype({ total, streak, stars, joined, languages }),
    joined,
  }
}

export type Story = NonNullable<ReturnType<typeof makeStory>>

export function makeDemoStory(year: number): Story {
  const yearLen = isLeapYear(year) ? 366 : 365
  const jan1Ms = Date.UTC(year, 0, 1)
  const streakStart = Math.round((Date.UTC(year, 9, 18) - jan1Ms) / DAY_MS)
  const streakEnd = streakStart + 37

  const days: ContributionDay[] = Array.from({ length: yearLen }, (_, i) => {
    const dt = new Date(jan1Ms + i * DAY_MS)
    const date = dt.toISOString().slice(0, 10)
    const month = dt.getUTCMonth()
    const weekday = dt.getUTCDay()

    let count = 0
    if (i >= streakStart && i <= streakEnd) {
      count = month === 10 && dt.getUTCDate() === 14 ? 42 : month === 10 ? (weekday === 6 ? 12 : 6) : 3
    } else if (i === streakStart - 1 || i === streakEnd + 1) {
      count = 0
    } else if (weekday === 6) {
      count = month === 10 ? 11 : month % 2 === 0 ? 5 : 4
    } else if (weekday === 1 || weekday === 3) {
      count = (i + month) % 3 === 0 ? 3 : 2
    } else if (weekday === 5 && i % 2 === 0) {
      count = 2
    } else if (month === 2 || month === 5 || month === 8) {
      count = weekday === 2 && i % 2 === 1 ? 4 : 0
    }

    return {
      date,
      contributionCount: count,
      contributionLevel:
        count === 0
          ? "NONE"
          : count <= 2
            ? "FIRST_QUARTILE"
            : count <= 5
              ? "SECOND_QUARTILE"
              : count <= 9
                ? "THIRD_QUARTILE"
                : "FOURTH_QUARTILE",
    }
  })

  return makeStory("demo", year, days, {
    createdAt: "2018-05-14T00:00:00Z",
    stars: 42,
    publicRepos: 18,
    languages: [
      { name: "JavaScript", bytes: 58_000, color: "#f1e05a" },
      { name: "TypeScript", bytes: 18_000, color: "#3178c6" },
      { name: "CSS", bytes: 13_000, color: "#563d7c" },
      { name: "Python", bytes: 8_000, color: "#3572A5" },
      { name: "SCSS", bytes: 3_000, color: "#c6538c" },
    ],
    yearlyTotals: [
      { year: year - 8, total: 64 },
      { year: year - 7, total: 182 },
      { year: year - 6, total: 290 },
      { year: year - 5, total: 410 },
      { year: year - 4, total: 340 },
      { year: year - 3, total: 495 },
      { year: year - 2, total: 580 },
      { year: year - 1, total: 664 },
      { year, total: 890 },
    ],
  })!
}
