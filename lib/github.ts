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
export const GITHUB_TIMEOUT_MS = 15000;
export const CONTRIBS_TIMEOUT_MS = 4000;
export const WINDOW_DAYS = 90;
export const YEAR_WINDOW_SPAN_DAYS = 364;
const NINETY_DAYS_MS = WINDOW_DAYS * 24 * 60 * 60 * 1000;
const YEAR_SPAN_MS = YEAR_WINDOW_SPAN_DAYS * 24 * 60 * 60 * 1000;

export const FIGHTER_ACTIVITY_QUERY = `
query FighterActivity($login: String!, $from: DateTime!, $yearFrom: DateTime!, $to: DateTime!) {
  user(login: $login) {
    id
    login
    name
    avatarUrl
    url
    createdAt
    followers {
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
  }
}
`.trim();

export const FIGHTER_REPOS_QUERY = `
query FighterRepos($login: String!) {
  user(login: $login) {
    id
    pullRequests {
      totalCount
    }
    issues {
      totalCount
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
    user?: unknown;
  } | null;
  errors?: unknown;
  message?: unknown;
}

type SingleGraphQLQueryResult =
  | {
      kind: "ok";
      user: Record<string, unknown>;
    }
  | {
      kind: "not_found";
    }
  | {
      kind: "rate_limited";
      failure: Extract<GitHubFetchResult, { ok: false }>;
    }
  | {
      kind: "unavailable";
      failure: Extract<GitHubFetchResult, { ok: false }>;
    };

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

function isUserNotFoundError(err: GraphQLErrorItem): boolean {
  return (
    err.type === "NOT_FOUND" &&
    Array.isArray(err.path) &&
    err.path.length === 1 &&
    err.path[0] === "user"
  );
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
    (repositoriesContributedTo !== undefined &&
      (!isRecord(repositoriesContributedTo) ||
        !isNonNegativeInteger(repositoriesContributedTo.totalCount)))
  ) {
    return null;
  }

  const contributedToCount =
    isRecord(repositoriesContributedTo) &&
    isNonNegativeInteger(repositoriesContributedTo.totalCount)
      ? repositoriesContributedTo.totalCount
      : 0;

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
      contributedTo: contributedToCount,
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
      contributedTo: contributedToCount,
      totalStarsEarned,
      ...contributionStats,
      languages,
      weeks: parsedWeeks,
    },
  };
}

type ParsedPublicContribs = NonNullable<
  ReturnType<typeof parsePublicContribsCalendar>
>;

export async function fetchPublicContribsCalendar(
  login: string,
  contribsFetchFn: typeof fetch,
  parentSignal?: AbortSignal,
): Promise<ParsedPublicContribs | null> {
  if (parentSignal?.aborted) {
    return null;
  }

  const controller = new AbortController();
  const onParentAbort = () => controller.abort();
  parentSignal?.addEventListener("abort", onParentAbort, { once: true });
  const timeoutHandle = setTimeout(() => controller.abort(), CONTRIBS_TIMEOUT_MS);

  try {
    const response = await contribsFetchFn(
      `https://github.com/${encodeURIComponent(login)}.contribs`,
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
      return null;
    }

    const raw: unknown = await response.json();
    return parsePublicContribsCalendar(raw);
  } catch {
    return null;
  } finally {
    clearTimeout(timeoutHandle);
    parentSignal?.removeEventListener("abort", onParentAbort);
  }
}

function applyPublicContribsEnrichment(
  profile: RawFighterProfile,
  parsed: ParsedPublicContribs | null,
): RawFighterProfile {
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

async function executeSingleGraphQLQuery(params: {
  query: string;
  variables: Record<string, string>;
  token: string;
  now: Date;
  fetchFn: typeof fetch;
  signal: AbortSignal;
}): Promise<SingleGraphQLQueryResult> {
  let response: Response;
  try {
    response = await params.fetchFn(GITHUB_GRAPHQL_ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${params.token}`,
        "Content-Type": "application/json",
        Accept: "application/vnd.github+json",
        "User-Agent": "allegedly-app",
      },
      body: JSON.stringify({
        query: params.query,
        variables: params.variables,
      }),
      cache: "no-store",
      signal: params.signal,
    });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      return {
        kind: "unavailable",
        failure: unavailableFailure(
          "GitHub took too long to respond. Please try again.",
        ),
      };
    }
    return {
      kind: "unavailable",
      failure: unavailableFailure("Could not reach GitHub. Please try again."),
    };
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
    return {
      kind: "rate_limited",
      failure: rateLimitFailure(response.headers, params.now),
    };
  }

  if (!response.ok) {
    return {
      kind: "unavailable",
      failure: unavailableFailure(
        "GitHub is currently unavailable. Please try again.",
      ),
    };
  }

  if (!body) {
    return {
      kind: "unavailable",
      failure: unavailableFailure("Received an unreadable response from GitHub."),
    };
  }

  const rawErrors = Array.isArray(body.errors)
    ? body.errors.filter(isRecord).map((item) => item as GraphQLErrorItem)
    : [];

  if (rawErrors.some(isRateLimitGraphQLError)) {
    return {
      kind: "rate_limited",
      failure: rateLimitFailure(response.headers, params.now),
    };
  }

  let hasNotFoundError = false;
  for (const err of rawErrors) {
    if (isUserNotFoundError(err)) {
      hasNotFoundError = true;
    } else {
      return {
        kind: "unavailable",
        failure: unavailableFailure(
          "GitHub returned an incomplete GraphQL response. Please try again.",
        ),
      };
    }
  }

  if (hasNotFoundError) {
    return { kind: "not_found" };
  }

  if (!isRecord(body.data)) {
    return {
      kind: "unavailable",
      failure: unavailableFailure("GitHub returned incomplete profile data."),
    };
  }

  if (!isRecord(body.data.user)) {
    return {
      kind: "unavailable",
      failure: unavailableFailure(
        "GitHub returned incomplete fighter statistics. Please try again.",
      ),
    };
  }

  return {
    kind: "ok",
    user: body.data.user,
  };
}

function mergeFighterQueryNodes(
  activityUser: Record<string, unknown>,
  reposUser: Record<string, unknown>,
  now: Date,
): RawFighterProfile | null {
  if (
    !isNonEmptyString(activityUser.id) ||
    !isNonEmptyString(reposUser.id) ||
    activityUser.id !== reposUser.id
  ) {
    return null;
  }

  return parseFighterNode({ ...activityUser, ...reposUser }, now);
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
  const effectiveContribsFetchFn =
    params.contribsFetchFn === null
      ? null
      : (params.contribsFetchFn ?? (params.fetchFn ? null : fetch));

  const graphqlController = new AbortController();
  const graphqlTimeoutHandle = setTimeout(
    () => graphqlController.abort(),
    timeoutMs,
  );
  const contribsController = new AbortController();

  const contribsPromise = effectiveContribsFetchFn
    ? Promise.all([
        fetchPublicContribsCalendar(
          params.left,
          effectiveContribsFetchFn,
          contribsController.signal,
        ),
        fetchPublicContribsCalendar(
          params.right,
          effectiveContribsFetchFn,
          contribsController.signal,
        ),
      ])
    : null;

  const [leftActivity, leftRepos, rightActivity, rightRepos] = await Promise.all([
    executeSingleGraphQLQuery({
      query: FIGHTER_ACTIVITY_QUERY,
      variables: {
        login: params.left,
        from: window.from,
        yearFrom,
        to: window.to,
      },
      token: params.token,
      now,
      fetchFn,
      signal: graphqlController.signal,
    }),
    executeSingleGraphQLQuery({
      query: FIGHTER_REPOS_QUERY,
      variables: {
        login: params.left,
      },
      token: params.token,
      now,
      fetchFn,
      signal: graphqlController.signal,
    }),
    executeSingleGraphQLQuery({
      query: FIGHTER_ACTIVITY_QUERY,
      variables: {
        login: params.right,
        from: window.from,
        yearFrom,
        to: window.to,
      },
      token: params.token,
      now,
      fetchFn,
      signal: graphqlController.signal,
    }),
    executeSingleGraphQLQuery({
      query: FIGHTER_REPOS_QUERY,
      variables: {
        login: params.right,
      },
      token: params.token,
      now,
      fetchFn,
      signal: graphqlController.signal,
    }),
  ]).finally(() => {
    clearTimeout(graphqlTimeoutHandle);
  });

  const results = [leftActivity, leftRepos, rightActivity, rightRepos];

  for (const result of results) {
    if (result.kind === "rate_limited") {
      contribsController.abort();
      return result.failure;
    }
  }

  for (const result of results) {
    if (result.kind === "unavailable") {
      contribsController.abort();
      return result.failure;
    }
  }

  const missingSides = new Set<BattleSide>();
  if (leftActivity.kind === "not_found" || leftRepos.kind === "not_found") {
    missingSides.add("left");
  }
  if (rightActivity.kind === "not_found" || rightRepos.kind === "not_found") {
    missingSides.add("right");
  }

  if (missingSides.size > 0) {
    contribsController.abort();
    return buildNotFoundError(missingSides, params.left, params.right);
  }

  if (
    leftActivity.kind !== "ok" ||
    leftRepos.kind !== "ok" ||
    rightActivity.kind !== "ok" ||
    rightRepos.kind !== "ok"
  ) {
    contribsController.abort();
    return unavailableFailure(
      "GitHub returned incomplete fighter statistics. Please try again.",
    );
  }

  let leftProfile = mergeFighterQueryNodes(leftActivity.user, leftRepos.user, now);
  let rightProfile = mergeFighterQueryNodes(rightActivity.user, rightRepos.user, now);

  if (!leftProfile || !rightProfile) {
    contribsController.abort();
    return unavailableFailure(
      "GitHub returned incomplete fighter statistics. Please try again.",
    );
  }

  if (contribsPromise) {
    const [leftContribs, rightContribs] = await contribsPromise;
    leftProfile = applyPublicContribsEnrichment(leftProfile, leftContribs);
    rightProfile = applyPublicContribsEnrichment(rightProfile, rightContribs);
  }

  return {
    ok: true,
    left: leftProfile,
    right: rightProfile,
    window,
    fetchedAt,
  };
}
