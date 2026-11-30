import {
  aggregateTopLanguages,
  computeAccountAge,
  computeContributionStats,
  parsePublicContribsCalendar,
  type RepoLanguageInput,
} from "./telemetry";
import type {
  BattleErrorResponse,
  BattleSide,
  BattleWindow,
  ContributionDay,
  ContributionLevel,
  ContributionWeek,
  EligibleRepo,
  RawFighterProfile,
} from "./types";

export const GITHUB_GRAPHQL_ENDPOINT = "https://api.github.com/graphql";
export const GITHUB_TIMEOUT_MS = 8000;
export const CONTRIBS_TIMEOUT_MS = 3500;
export const WINDOW_DAYS = 90;
export const YEAR_WINDOW_SPAN_DAYS = 364;
const NINETY_DAYS_MS = WINDOW_DAYS * 24 * 60 * 60 * 1000;
const YEAR_SPAN_MS = YEAR_WINDOW_SPAN_DAYS * 24 * 60 * 60 * 1000;

export const BATTLE_GRAPHQL_QUERY = `
query Battle($left: String!, $right: String!, $from: DateTime!, $yearFrom: DateTime!, $to: DateTime!) {
  left: user(login: $left) { ...Fighter }
  right: user(login: $right) { ...Fighter }
}

fragment Fighter on User {
  id
  login
  name
  avatarUrl
  url
  createdAt
  followers {
    totalCount
  }
  pullRequests {
    totalCount
  }
  issues {
    totalCount
  }
  repositoriesContributedTo(contributionTypes: [COMMIT, ISSUE, PULL_REQUEST, REPOSITORY]) {
    totalCount
  }
  contributionsCollection(from: $from, to: $to) {
    totalCommitContributions
    totalPullRequestContributions
    totalPullRequestReviewContributions
    restrictedContributionsCount
  }
  yearlyContributions: contributionsCollection(from: $yearFrom, to: $to) {
    totalIssueContributions
    restrictedContributionsCount
    contributionCalendar {
      totalContributions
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
    first: 25
    privacy: PUBLIC
    isFork: false
    ownerAffiliations: [OWNER]
    orderBy: { field: STARGAZERS, direction: DESC }
  ) {
    totalCount
    nodes {
      nameWithOwner
      url
      stargazerCount
      primaryLanguage {
        name
        color
      }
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
`.trim();

export type GitHubFetchResult =
  | {
      ok: true;
      left: RawFighterProfile;
      right: RawFighterProfile;
      window: BattleWindow;
      fetchedAt: string;
    }
  | {
      ok: false;
      status: 404 | 429 | 502;
      error: BattleErrorResponse;
      retryAfterSeconds?: number;
    };

interface GraphQLErrorItem {
  type?: unknown;
  path?: unknown;
  message?: unknown;
  extensions?: { code?: unknown } | null;
}

interface GraphQLResponseBody {
  data?: {
    left?: unknown;
    right?: unknown;
  } | null;
  errors?: unknown;
  message?: unknown;
}

export function computeRollingWindow(now: Date = new Date()): {
  window: BattleWindow;
  yearFrom: string;
  fetchedAt: string;
} {
  const to = now.toISOString();
  const from = new Date(now.getTime() - NINETY_DAYS_MS).toISOString();
  const yearFrom = new Date(now.getTime() - YEAR_SPAN_MS).toISOString();
  return {
    window: { from, to },
    yearFrom,
    fetchedAt: to,
  };
}

export function parseRetryAfterSeconds(
  headers: Headers,
  now: Date = new Date(),
): number | undefined {
  const retryAfter = headers.get("retry-after")?.trim();
  if (retryAfter) {
    if (/^\d+$/.test(retryAfter)) {
      return Math.max(1, Number(retryAfter));
    }
    const parsedDate = Date.parse(retryAfter);
    if (Number.isFinite(parsedDate)) {
      return Math.max(1, Math.ceil((parsedDate - now.getTime()) / 1000));
    }
  }

  const remaining = headers.get("x-ratelimit-remaining")?.trim();
  const reset = headers.get("x-ratelimit-reset")?.trim();
  if (remaining === "0" && reset && /^\d+$/.test(reset)) {
    const resetEpochSeconds = Number(reset);
    const diff = Math.ceil(resetEpochSeconds - now.getTime() / 1000);
    return Math.max(1, diff);
  }

  return undefined;
}

const VALID_CONTRIBUTION_LEVELS = new Set<ContributionLevel>([
  "NONE",
  "FIRST_QUARTILE",
  "SECOND_QUARTILE",
  "THIRD_QUARTILE",
  "FOURTH_QUARTILE",
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

function isContributionLevel(value: unknown): value is ContributionLevel {
  return (
    typeof value === "string" &&
    VALID_CONTRIBUTION_LEVELS.has(value as ContributionLevel)
  );
}

function isRateLimitGraphQLError(err: GraphQLErrorItem): boolean {
  const type = typeof err.type === "string" ? err.type.toUpperCase() : "";
  const code =
    isRecord(err.extensions) && typeof err.extensions.code === "string"
      ? err.extensions.code.toUpperCase()
      : "";
  const message = typeof err.message === "string" ? err.message : "";

  return (
    type === "RATE_LIMITED" ||
    type === "RATE_LIMIT" ||
    code === "RATE_LIMITED" ||
    /rate\s*limit/i.test(message)
  );
}

function getNotFoundSide(err: GraphQLErrorItem): BattleSide | null {
  if (err.type !== "NOT_FOUND" || !Array.isArray(err.path) || err.path.length !== 1) {
    return null;
  }
  const target = err.path[0];
  if (target === "left" || target === "right") {
    return target;
  }
  return null;
}

function parsePrimaryLanguage(
  value: unknown,
): { name: string; color: string | null } | null | undefined {
  if (value === undefined || value === null) {
    return null;
  }
  if (!isRecord(value) || !isNonEmptyString(value.name)) {
    return undefined;
  }
  if (
    value.color !== null &&
    value.color !== undefined &&
    typeof value.color !== "string"
  ) {
    return undefined;
  }
  return {
    name: value.name,
    color: value.color ?? null,
  };
}

function parseRepoLanguageEdges(
  languagesObj: unknown,
): Array<{ name: string; color: string | null; size: number }> | null {
  if (languagesObj === undefined || languagesObj === null) {
    return [];
  }
  if (!isRecord(languagesObj) || !Array.isArray(languagesObj.edges)) {
    return null;
  }

  const result: Array<{ name: string; color: string | null; size: number }> = [];
  for (const edge of languagesObj.edges) {
    if (!isRecord(edge) || !isNonNegativeInteger(edge.size) || !isRecord(edge.node)) {
      return null;
    }
    const langNode = parsePrimaryLanguage(edge.node);
    if (!langNode) {
      return null;
    }
    result.push({
      name: langNode.name,
      color: langNode.color,
      size: edge.size,
    });
  }
  return result;
}

function parseWeeks(rawWeeks: unknown): ContributionWeek[] | null {
  if (!Array.isArray(rawWeeks)) return null;

  const weeks: ContributionWeek[] = [];
  for (const week of rawWeeks) {
    if (!isRecord(week) || !Array.isArray(week.contributionDays)) {
      return null;
    }

    const days: ContributionDay[] = [];
    for (const day of week.contributionDays) {
      if (
        !isRecord(day) ||
        !isNonEmptyString(day.date) ||
        !isNonNegativeInteger(day.contributionCount) ||
        !isContributionLevel(day.contributionLevel)
      ) {
        return null;
      }
      days.push({
        date: day.date,
        contributionCount: day.contributionCount,
        contributionLevel: day.contributionLevel,
      });
    }
    weeks.push({ contributionDays: days });
  }

  return weeks;
}

function parseFighterNode(node: unknown, now: Date): RawFighterProfile | null {
  if (!isRecord(node)) return null;

  const {
    id,
    login,
    name,
    avatarUrl,
    url,
    createdAt,
    followers,
    pullRequests,
    issues,
    repositoriesContributedTo,
    contributionsCollection,
    yearlyContributions,
    repositories,
  } = node;

  if (
    !isNonEmptyString(id) ||
    !isNonEmptyString(login) ||
    !(name === null || typeof name === "string") ||
    !isNonEmptyString(avatarUrl) ||
    !isNonEmptyString(url) ||
    !isNonEmptyString(createdAt)
  ) {
    return null;
  }

  if (
    !isRecord(followers) ||
    !isNonNegativeInteger(followers.totalCount) ||
    !isRecord(pullRequests) ||
    !isNonNegativeInteger(pullRequests.totalCount) ||
    !isRecord(issues) ||
    !isNonNegativeInteger(issues.totalCount) ||
    !isRecord(repositoriesContributedTo) ||
    !isNonNegativeInteger(repositoriesContributedTo.totalCount)
  ) {
    return null;
  }

  if (!isRecord(contributionsCollection)) return null;

  const {
    totalCommitContributions,
    totalPullRequestContributions,
    totalPullRequestReviewContributions,
    restrictedContributionsCount,
  } = contributionsCollection;

  if (
    !isNonNegativeInteger(totalCommitContributions) ||
    !isNonNegativeInteger(totalPullRequestContributions) ||
    !isNonNegativeInteger(totalPullRequestReviewContributions) ||
    !isNonNegativeInteger(restrictedContributionsCount)
  ) {
    return null;
  }

  if (
    !isRecord(yearlyContributions) ||
    !isNonNegativeInteger(yearlyContributions.totalIssueContributions) ||
    !isNonNegativeInteger(yearlyContributions.restrictedContributionsCount) ||
    !isRecord(yearlyContributions.contributionCalendar) ||
    !isNonNegativeInteger(yearlyContributions.contributionCalendar.totalContributions)
  ) {
    return null;
  }

  const parsedWeeks = parseWeeks(yearlyContributions.contributionCalendar.weeks);
  if (!parsedWeeks) {
    return null;
  }

  if (
    !isRecord(repositories) ||
    !isNonNegativeInteger(repositories.totalCount) ||
    !Array.isArray(repositories.nodes)
  ) {
    return null;
  }

  const allRepos: EligibleRepo[] = [];
  const languageInputs: RepoLanguageInput[] = [];

  for (const repoNode of repositories.nodes) {
    if (!isRecord(repoNode)) return null;
    const primaryLanguage = parsePrimaryLanguage(repoNode.primaryLanguage);
    const repoLanguages = parseRepoLanguageEdges(repoNode.languages);
    if (
      !isNonEmptyString(repoNode.nameWithOwner) ||
      !isNonEmptyString(repoNode.url) ||
      !isNonNegativeInteger(repoNode.stargazerCount) ||
      primaryLanguage === undefined ||
      repoLanguages === null
    ) {
      return null;
    }

    allRepos.push({
      nameWithOwner: repoNode.nameWithOwner,
      url: repoNode.url,
      stargazerCount: repoNode.stargazerCount,
      primaryLanguage,
    });
    languageInputs.push({ languages: repoLanguages });
  }

  const totalStarsEarned = allRepos.reduce(
    (sum, repo) => sum + repo.stargazerCount,
    0,
  );
  const topThreeRepos = allRepos.slice(0, 3);
  const contributionStats = computeContributionStats(
    parsedWeeks,
    yearlyContributions.contributionCalendar.totalContributions,
  );
  const accountAge = computeAccountAge(createdAt, now);
  const languages = aggregateTopLanguages(languageInputs);
  const includesPrivateContributions =
    restrictedContributionsCount > 0 ||
    yearlyContributions.restrictedContributionsCount > 0;

  return {
    id,
    login,
    name,
    avatarUrl,
    url,
    metrics: {
      yearlyContributions: contributionStats.yearlyContributions,
      commits90d: totalCommitContributions,
      restrictedContributions90d: restrictedContributionsCount,
      longestStreakDays: contributionStats.longestStreak.days,
      currentStreakDays: contributionStats.currentStreak.days,
      activeDays: contributionStats.activeDays,
      allTimePullRequests: pullRequests.totalCount,
      pullRequests90d: totalPullRequestContributions,
      reviews90d: totalPullRequestReviewContributions,
      allTimeIssues: issues.totalCount,
      stars: totalStarsEarned,
      publicRepos: repositories.totalCount,
      followers: followers.totalCount,
      contributedTo: repositoriesContributedTo.totalCount,
      accountAgeDays: accountAge.totalDays,
    },
    repositories: topThreeRepos,
    telemetry: {
      createdAt,
      includesPrivateContributions,
      accountAge,
      followers: followers.totalCount,
      publicRepos: repositories.totalCount,
      allTimePullRequests: pullRequests.totalCount,
      allTimeIssues: issues.totalCount,
      yearlyIssues: yearlyContributions.totalIssueContributions,
      contributedTo: repositoriesContributedTo.totalCount,
      totalStarsEarned,
      ...contributionStats,
      languages,
      weeks: parsedWeeks,
    },
  };
}

async function enrichProfileWithPublicContribs(
  profile: RawFighterProfile,
  contribsFetchFn: typeof fetch,
): Promise<RawFighterProfile> {
  const controller = new AbortController();
  const timeoutHandle = setTimeout(() => controller.abort(), CONTRIBS_TIMEOUT_MS);

  try {
    const response = await contribsFetchFn(
      `https://github.com/${encodeURIComponent(profile.login)}.contribs`,
      {
        headers: {
          Accept: "application/json",
          "User-Agent": "allegedly-app",
        },
        cache: "no-store",
        signal: controller.signal,
      },
    );

    if (!response.ok) {
      return profile;
    }

    const raw: unknown = await response.json();
    const parsed = parsePublicContribsCalendar(raw);
    if (!parsed || !profile.telemetry) {
      return profile;
    }

    // Prefer the profile calendar when it exposes equal or higher totals (such as anonymized private/org activity).
    if (parsed.totalContributions < profile.telemetry.yearlyContributions) {
      return profile;
    }

    const stats = computeContributionStats(parsed.weeks, parsed.totalContributions);

    return {
      ...profile,
      metrics: {
        ...profile.metrics,
        yearlyContributions: stats.yearlyContributions,
        longestStreakDays: stats.longestStreak.days,
        currentStreakDays: stats.currentStreak.days,
        activeDays: stats.activeDays,
      },
      telemetry: {
        ...profile.telemetry,
        includesPrivateContributions:
          profile.telemetry.includesPrivateContributions ||
          parsed.includesPrivateContributions,
        ...stats,
        weeks: parsed.weeks,
      },
    };
  } catch {
    return profile;
  } finally {
    clearTimeout(timeoutHandle);
  }
}

function rateLimitFailure(
  headers: Headers,
  now: Date,
): Extract<GitHubFetchResult, { ok: false }> {
  const retryAfterSeconds = parseRetryAfterSeconds(headers, now);
  return {
    ok: false,
    status: 429,
    retryAfterSeconds,
    error: {
      code: "RATE_LIMITED",
      message: retryAfterSeconds
        ? `GitHub API rate limit reached. Try again in about ${retryAfterSeconds} seconds.`
        : "GitHub API rate limit reached. Please try again shortly.",
      ...(retryAfterSeconds !== undefined ? { retryAfterSeconds } : {}),
    },
  };
}

function unavailableFailure(message: string): Extract<GitHubFetchResult, { ok: false }> {
  return {
    ok: false,
    status: 502,
    error: {
      code: "GITHUB_UNAVAILABLE",
      message,
    },
  };
}

function buildNotFoundError(
  missingSides: Set<BattleSide>,
  leftHandle: string,
  rightHandle: string,
): Extract<GitHubFetchResult, { ok: false }> {
  const missingLeft = missingSides.has("left");
  const missingRight = missingSides.has("right");

  if (missingLeft && missingRight) {
    return {
      ok: false,
      status: 404,
      error: {
        code: "PROFILE_NOT_FOUND",
        side: "both",
        message: `Neither @${leftHandle} nor @${rightHandle} could be found on GitHub.`,
      },
    };
  }

  const side: BattleSide = missingLeft ? "left" : "right";
  const handle = missingLeft ? leftHandle : rightHandle;
  return {
    ok: false,
    status: 404,
    error: {
      code: "PROFILE_NOT_FOUND",
      side,
      message: `GitHub profile @${handle} was not found.`,
    },
  };
}

export async function fetchGitHubBattleProfiles(params: {
  left: string;
  right: string;
  token: string;
  now?: Date;
  fetchFn?: typeof fetch;
  contribsFetchFn?: typeof fetch | null;
  timeoutMs?: number;
}): Promise<GitHubFetchResult> {
  const now = params.now ?? new Date();
  const { window, yearFrom, fetchedAt } = computeRollingWindow(now);
  const fetchFn = params.fetchFn ?? fetch;
  const timeoutMs = params.timeoutMs ?? GITHUB_TIMEOUT_MS;

  const controller = new AbortController();
  const timeoutHandle = setTimeout(() => controller.abort(), timeoutMs);

  let response: Response;
  try {
    response = await fetchFn(GITHUB_GRAPHQL_ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${params.token}`,
        "Content-Type": "application/json",
        Accept: "application/vnd.github+json",
        "User-Agent": "allegedly-app",
      },
      body: JSON.stringify({
        query: BATTLE_GRAPHQL_QUERY,
        variables: {
          left: params.left,
          right: params.right,
          from: window.from,
          yearFrom,
          to: window.to,
        },
      }),
      cache: "no-store",
      signal: controller.signal,
    });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      return unavailableFailure("GitHub took too long to respond. Please try again.");
    }
    return unavailableFailure("Could not reach GitHub. Please try again.");
  } finally {
    clearTimeout(timeoutHandle);
  }

  let body: GraphQLResponseBody | null = null;
  try {
    const parsed: unknown = await response.json();
    if (isRecord(parsed)) {
      body = parsed as GraphQLResponseBody;
    }
  } catch {
    body = null;
  }

  const bodyMessage = body && typeof body.message === "string" ? body.message : "";
  const isHttpRateLimited =
    response.status === 429 ||
    (response.status === 403 &&
      (response.headers.get("x-ratelimit-remaining") === "0" ||
        response.headers.has("retry-after") ||
        /rate\s*limit/i.test(bodyMessage)));

  if (isHttpRateLimited) {
    return rateLimitFailure(response.headers, now);
  }

  if (!response.ok) {
    return unavailableFailure("GitHub is currently unavailable. Please try again.");
  }

  if (!body) {
    return unavailableFailure("Received an unreadable response from GitHub.");
  }

  const rawErrors = Array.isArray(body.errors)
    ? body.errors.filter(isRecord).map((item) => item as GraphQLErrorItem)
    : [];

  if (rawErrors.some(isRateLimitGraphQLError)) {
    return rateLimitFailure(response.headers, now);
  }

  const missingSides = new Set<BattleSide>();
  for (const err of rawErrors) {
    const notFoundSide = getNotFoundSide(err);
    if (notFoundSide) {
      missingSides.add(notFoundSide);
    } else {
      return unavailableFailure(
        "GitHub returned an incomplete GraphQL response. Please try again.",
      );
    }
  }

  if (missingSides.size > 0) {
    return buildNotFoundError(missingSides, params.left, params.right);
  }

  if (!isRecord(body.data)) {
    return unavailableFailure("GitHub returned incomplete profile data.");
  }

  let leftProfile = parseFighterNode(body.data.left, now);
  let rightProfile = parseFighterNode(body.data.right, now);

  if (!leftProfile || !rightProfile) {
    return unavailableFailure(
      "GitHub returned incomplete fighter statistics. Please try again.",
    );
  }

  const effectiveContribsFetchFn =
    params.contribsFetchFn === null
      ? null
      : (params.contribsFetchFn ?? (params.fetchFn ? null : fetch));

  if (effectiveContribsFetchFn) {
    [leftProfile, rightProfile] = await Promise.all([
      enrichProfileWithPublicContribs(leftProfile, effectiveContribsFetchFn),
      enrichProfileWithPublicContribs(rightProfile, effectiveContribsFetchFn),
    ]);
  }

  return {
    ok: true,
    left: leftProfile,
    right: rightProfile,
    window,
    fetchedAt,
  };
}
