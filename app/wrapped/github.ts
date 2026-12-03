import {
  fetchPublicContribsCalendar,
  GITHUB_GRAPHQL_ENDPOINT,
  GITHUB_TIMEOUT_MS,
} from "@/lib/github"
import type { ContributionDay, ContributionLevel } from "@/lib/types"

const AVATAR_TIMEOUT_MS = 2500
const AVATAR_MAX_BYTES = 250_000
const DAY_MS = 86_400_000
const MAX_TIMELINE_YEARS = 10

const VALID_LEVELS = new Set<ContributionLevel>([
  "NONE",
  "FIRST_QUARTILE",
  "SECOND_QUARTILE",
  "THIRD_QUARTILE",
  "FOURTH_QUARTILE",
])

export const WRAPPED_PROFILE_QUERY = `
query WrappedProfile($login: String!, $from: DateTime!, $to: DateTime!) {
  user(login: $login) {
    login
    name
    avatarUrl
    createdAt
    contributionsCollection(from: $from, to: $to) {
      contributionCalendar {
        weeks {
          contributionDays {
            date
            contributionCount
            contributionLevel
          }
        }
      }
    }
    repositories(
      first: 50
      privacy: PUBLIC
      isFork: false
      ownerAffiliations: [OWNER]
      orderBy: { field: STARGAZERS, direction: DESC }
    ) {
      totalCount
      nodes {
        stargazerCount
        languages(first: 8, orderBy: { field: SIZE, direction: DESC }) {
          edges {
            size
            node {
              name
              color
            }
          }
        }
      }
    }
  }
}
`.trim()

export interface WrappedLanguageInput {
  name: string
  bytes: number
  color?: string | null
}

export interface YearlyTotal {
  year: number
  total: number
}

export interface WrappedProfileData {
  handle: string
  name: string | null
  avatarDataUrl: string | null
  createdAt: string | null
  stars: number
  publicRepos: number
  languages: WrappedLanguageInput[]
  yearlyTotals: YearlyTotal[]
  days: ContributionDay[]
}

export interface FetchWrappedOptions {
  token?: string
  fetchFn?: typeof fetch
  now?: Date
}

interface ParsedMeta {
  handle: string
  name: string | null
  avatarUrl: string | null
  createdAt: string | null
  stars: number
  publicRepos: number
  languages: WrappedLanguageInput[]
}

type GraphQLQueryOutcome =
  | {
      kind: "ok"
      meta: ParsedMeta
      days: ContributionDay[]
    }
  | {
      kind: "not_found"
    }
  | {
      kind: "failed"
    }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function nonEmptyString(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0
    ? value.trim()
    : null
}

function nonNegInt(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) && value >= 0
    ? value
    : null
}

function parseContributionDaysFromWeeks(
  rawWeeks: unknown
): ContributionDay[] | null {
  if (!Array.isArray(rawWeeks)) return null
  const days: ContributionDay[] = []
  for (const week of rawWeeks) {
    if (!isRecord(week) || !Array.isArray(week.contributionDays)) return null
    for (const day of week.contributionDays) {
      if (
        !isRecord(day) ||
        typeof day.date !== "string" ||
        !day.date ||
        typeof day.contributionCount !== "number" ||
        !Number.isInteger(day.contributionCount) ||
        day.contributionCount < 0
      ) {
        return null
      }
      const level =
        typeof day.contributionLevel === "string" &&
        VALID_LEVELS.has(day.contributionLevel as ContributionLevel)
          ? (day.contributionLevel as ContributionLevel)
          : "NONE"
      days.push({
        date: day.date,
        contributionCount: day.contributionCount,
        contributionLevel: level,
      })
    }
  }
  return days
}

function computeYearWindow(
  year: number,
  now: Date
): { from: string; to: string } {
  const yearStartMs = Date.UTC(year, 0, 1, 0, 0, 0)
  // Clamp to 364d 23h59m59s after Jan 1 so leap years never exceed GitHub's 1-year limit.
  const yearCapMs = yearStartMs + 364 * DAY_MS + 86_399_000
  const toMs = Math.max(yearStartMs, Math.min(now.getTime(), yearCapMs))
  return {
    from: new Date(yearStartMs).toISOString(),
    to: new Date(toMs).toISOString(),
  }
}

async function fetchJsonWithTimeout(
  url: string,
  init: RequestInit,
  fetchFn: typeof fetch,
  timeoutMs: number
): Promise<{ status: number; ok: boolean; data: unknown } | null> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await fetchFn(url, {
      ...init,
      cache: "no-store",
      signal: controller.signal,
    })
    let data: unknown = null
    try {
      data = await response.json()
    } catch {
      data = null
    }
    return { status: response.status, ok: response.ok, data }
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

async function fetchGraphQLWrappedProfile(
  handle: string,
  year: number,
  token: string,
  fetchFn: typeof fetch,
  now: Date
): Promise<GraphQLQueryOutcome> {
  const { from, to } = computeYearWindow(year, now)
  const result = await fetchJsonWithTimeout(
    GITHUB_GRAPHQL_ENDPOINT,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        Accept: "application/vnd.github+json",
        "User-Agent": "allegedly-app",
      },
      body: JSON.stringify({
        query: WRAPPED_PROFILE_QUERY,
        variables: { login: handle, from, to },
      }),
    },
    fetchFn,
    GITHUB_TIMEOUT_MS
  )

  if (!result || !result.ok || !isRecord(result.data)) {
    return { kind: "failed" }
  }

  const errors = Array.isArray(result.data.errors)
    ? result.data.errors.filter(isRecord)
    : []
  for (const err of errors) {
    if (
      err.type === "NOT_FOUND" &&
      Array.isArray(err.path) &&
      err.path.length === 1 &&
      err.path[0] === "user"
    ) {
      return { kind: "not_found" }
    }
  }
  if (errors.length > 0) {
    return { kind: "failed" }
  }

  const dataNode = isRecord(result.data.data) ? result.data.data : null
  const user = dataNode && isRecord(dataNode.user) ? dataNode.user : null
  if (!user) {
    return { kind: "failed" }
  }

  const login = nonEmptyString(user.login) ?? handle
  const name = typeof user.name === "string" ? user.name : null
  const avatarUrl = nonEmptyString(user.avatarUrl)
  const createdAt = nonEmptyString(user.createdAt)

  const collection = isRecord(user.contributionsCollection)
    ? user.contributionsCollection
    : null
  const calendar =
    collection && isRecord(collection.contributionCalendar)
      ? collection.contributionCalendar
      : null
  const days = calendar ? parseContributionDaysFromWeeks(calendar.weeks) : null
  if (!days) {
    return { kind: "failed" }
  }

  const reposNode = isRecord(user.repositories) ? user.repositories : null
  const nodes =
    reposNode && Array.isArray(reposNode.nodes) ? reposNode.nodes : []
  const publicRepos =
    (reposNode ? nonNegInt(reposNode.totalCount) : null) ?? nodes.length

  let stars = 0
  const langTotals = new Map<string, { bytes: number; color: string | null }>()

  for (const repo of nodes) {
    if (!isRecord(repo)) continue
    const repoStars = nonNegInt(repo.stargazerCount)
    if (repoStars !== null) stars += repoStars
    const langs = isRecord(repo.languages) ? repo.languages : null
    const edges = langs && Array.isArray(langs.edges) ? langs.edges : []
    for (const edge of edges) {
      if (!isRecord(edge)) continue
      const size = nonNegInt(edge.size)
      const langNode = isRecord(edge.node) ? edge.node : null
      const langName = langNode ? nonEmptyString(langNode.name) : null
      const langColor = langNode ? nonEmptyString(langNode.color) : null
      if (langName && size !== null && size > 0) {
        const prev = langTotals.get(langName)
        langTotals.set(langName, {
          bytes: (prev?.bytes ?? 0) + size,
          color: prev?.color ?? langColor,
        })
      }
    }
  }

  return {
    kind: "ok",
    meta: {
      handle: login,
      name,
      avatarUrl,
      createdAt,
      stars,
      publicRepos,
      languages: Array.from(langTotals.entries()).map(([langName, entry]) => ({
        name: langName,
        bytes: entry.bytes,
        color: entry.color,
      })),
    },
    days,
  }
}

async function fetchGraphQLYearlyTimeline(
  handle: string,
  joinedYear: number,
  currentYear: number,
  token: string,
  fetchFn: typeof fetch,
  now: Date
): Promise<YearlyTotal[]> {
  const startYear = Math.max(
    joinedYear,
    currentYear - (MAX_TIMELINE_YEARS - 1)
  )
  if (startYear > currentYear) return []

  const years: number[] = []
  for (let y = startYear; y <= currentYear; y++) {
    years.push(y)
  }

  const fields = years
    .map((y) => {
      const { from, to } = computeYearWindow(y, now)
      return `y${y}: contributionsCollection(from: "${from}", to: "${to}") { contributionCalendar { totalContributions } }`
    })
    .join("\n")

  const query = `query WrappedTimeline($login: String!) { user(login: $login) { ${fields} } }`

  const result = await fetchJsonWithTimeout(
    GITHUB_GRAPHQL_ENDPOINT,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        Accept: "application/vnd.github+json",
        "User-Agent": "allegedly-app",
      },
      body: JSON.stringify({ query, variables: { login: handle } }),
    },
    fetchFn,
    GITHUB_TIMEOUT_MS
  )

  if (!result || !result.ok || !isRecord(result.data)) return []
  const dataNode = isRecord(result.data.data) ? result.data.data : null
  const user = dataNode && isRecord(dataNode.user) ? dataNode.user : null
  if (!user) return []

  const totals: YearlyTotal[] = []
  for (const y of years) {
    const col = user[`y${y}`]
    if (!isRecord(col) || !isRecord(col.contributionCalendar)) continue
    const total = nonNegInt(col.contributionCalendar.totalContributions)
    if (total !== null) {
      totals.push({ year: y, total })
    }
  }
  return totals
}

async function fetchRestWrappedMeta(
  handle: string,
  fetchFn: typeof fetch
): Promise<
  | { status: "ok"; meta: ParsedMeta }
  | { status: "not_found" }
  | { status: "failed" }
> {
  const encoded = encodeURIComponent(handle)
  const headers = {
    Accept: "application/vnd.github+json",
    "User-Agent": "allegedly-app",
  }

  const [userRes, reposRes] = await Promise.all([
    fetchJsonWithTimeout(
      `https://api.github.com/users/${encoded}`,
      { headers },
      fetchFn,
      GITHUB_TIMEOUT_MS
    ),
    fetchJsonWithTimeout(
      `https://api.github.com/users/${encoded}/repos?per_page=100&type=owner&sort=updated`,
      { headers },
      fetchFn,
      GITHUB_TIMEOUT_MS
    ),
  ])

  if (userRes && userRes.status === 404) {
    return { status: "not_found" }
  }

  if (!userRes || !userRes.ok || !isRecord(userRes.data)) {
    return { status: "failed" }
  }

  const user = userRes.data
  const login = nonEmptyString(user.login) ?? handle
  const name = typeof user.name === "string" ? user.name : null
  const avatarUrl = nonEmptyString(user.avatar_url)
  const createdAt = nonEmptyString(user.created_at)
  const publicRepos = nonNegInt(user.public_repos) ?? 0

  let stars = 0
  const langWeights = new Map<string, number>()

  if (reposRes && reposRes.ok && Array.isArray(reposRes.data)) {
    for (const repo of reposRes.data) {
      if (!isRecord(repo) || repo.fork === true) continue
      const repoStars = nonNegInt(repo.stargazers_count)
      if (repoStars !== null) stars += repoStars
      const lang = nonEmptyString(repo.language)
      if (lang) {
        const size =
          typeof repo.size === "number" &&
          Number.isFinite(repo.size) &&
          repo.size > 0
            ? Math.round(repo.size)
            : 1
        langWeights.set(lang, (langWeights.get(lang) ?? 0) + Math.max(1, size))
      }
    }
  }

  return {
    status: "ok",
    meta: {
      handle: login,
      name,
      avatarUrl,
      createdAt,
      stars,
      publicRepos,
      languages: Array.from(langWeights.entries()).map(([langName, bytes]) => ({
        name: langName,
        bytes,
        color: null,
      })),
    },
  }
}

export async function fetchAvatarDataUrl(
  avatarUrl: string | null | undefined,
  fetchFn: typeof fetch = fetch
): Promise<string | null> {
  if (!avatarUrl) return null
  let parsed: URL
  try {
    parsed = new URL(avatarUrl)
  } catch {
    return null
  }
  if (
    parsed.protocol !== "https:" ||
    parsed.hostname !== "avatars.githubusercontent.com"
  ) {
    return null
  }
  parsed.searchParams.set("s", "240")

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), AVATAR_TIMEOUT_MS)
  try {
    const response = await fetchFn(parsed.toString(), {
      headers: {
        Accept: "image/*",
        "User-Agent": "allegedly-app",
      },
      cache: "no-store",
      signal: controller.signal,
    })
    if (!response.ok) return null
    const contentType = (response.headers.get("content-type") ?? "")
      .split(";")[0]
      .trim()
      .toLowerCase()
    if (!/^image\/[a-z0-9.+-]+$/.test(contentType)) {
      return null
    }
    const buf = await response.arrayBuffer()
    if (buf.byteLength === 0 || buf.byteLength > AVATAR_MAX_BYTES) {
      return null
    }
    const base64 = Buffer.from(buf).toString("base64")
    return `data:${contentType};base64,${base64}`
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

function selectYearDays(
  year: number,
  graphqlDays: ContributionDay[] | null,
  contribsDays: ContributionDay[] | null
): ContributionDay[] {
  const prefix = year + "-"
  const gDays = (graphqlDays ?? []).filter((d) => d.date.startsWith(prefix))
  const cDays = (contribsDays ?? []).filter((d) => d.date.startsWith(prefix))

  if (cDays.length > 0 && gDays.length > 0) {
    const gSum = gDays.reduce((sum, d) => sum + d.contributionCount, 0)
    const cSum = cDays.reduce((sum, d) => sum + d.contributionCount, 0)
    return cSum >= gSum ? cDays : gDays
  }
  return cDays.length > 0 ? cDays : gDays
}

export async function fetchWrappedProfile(
  handle: string,
  year: number,
  opts?: FetchWrappedOptions
): Promise<WrappedProfileData | null> {
  const fetchFn = opts?.fetchFn ?? fetch
  const now = opts?.now ?? new Date()
  const token =
    opts?.token !== undefined
      ? opts.token.trim()
      : (process.env.GITHUB_TOKEN ?? "").trim()

  let meta: ParsedMeta | null = null
  let graphqlDays: ContributionDay[] | null = null
  let contribsParsed: Awaited<ReturnType<typeof fetchPublicContribsCalendar>> =
    null

  if (token) {
    const [gql, contribs] = await Promise.all([
      fetchGraphQLWrappedProfile(handle, year, token, fetchFn, now),
      fetchPublicContribsCalendar(handle, fetchFn),
    ])
    contribsParsed = contribs

    if (gql.kind === "not_found") {
      return null
    }
    if (gql.kind === "ok") {
      meta = gql.meta
      graphqlDays = gql.days
    } else {
      const rest = await fetchRestWrappedMeta(handle, fetchFn)
      if (rest.status === "not_found" && !contribsParsed) {
        return null
      }
      if (rest.status === "ok") {
        meta = rest.meta
      }
    }
  } else {
    const [contribs, rest] = await Promise.all([
      fetchPublicContribsCalendar(handle, fetchFn),
      fetchRestWrappedMeta(handle, fetchFn),
    ])
    contribsParsed = contribs
    if (rest.status === "not_found" && !contribsParsed) {
      return null
    }
    if (rest.status === "ok") {
      meta = rest.meta
    }
  }

  const contribsDays = contribsParsed
    ? contribsParsed.weeks.flatMap((w) => w.contributionDays)
    : null
  const days = selectYearDays(year, graphqlDays, contribsDays)

  if (!days.length) {
    return null
  }

  const joinedYear =
    meta?.createdAt && Number.isFinite(Date.parse(meta.createdAt))
      ? new Date(meta.createdAt).getUTCFullYear()
      : null

  const [avatarDataUrl, yearlyTotals] = await Promise.all([
    meta?.avatarUrl
      ? fetchAvatarDataUrl(meta.avatarUrl, fetchFn)
      : Promise.resolve(null),
    token && joinedYear !== null
      ? fetchGraphQLYearlyTimeline(
          meta?.handle ?? handle,
          joinedYear,
          year,
          token,
          fetchFn,
          now
        )
      : Promise.resolve([]),
  ])

  return {
    handle: meta?.handle ?? handle,
    name: meta?.name ?? null,
    avatarDataUrl,
    createdAt: meta?.createdAt ?? null,
    stars: meta?.stars ?? 0,
    publicRepos: meta?.publicRepos ?? 0,
    languages: meta?.languages ?? [],
    yearlyTotals,
    days,
  }
}
