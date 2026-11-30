import { scoreBattle } from "./scoring";
import {
  aggregateTopLanguages,
  computeAccountAge,
  computeContributionStats,
} from "./telemetry";
import type {
  BattleSuccessResponse,
  ContributionDay,
  ContributionLevel,
  ContributionWeek,
  FighterMetrics,
  FighterTelemetry,
  LanguageStat,
  RawFighterProfile,
} from "./types";

export const SAMPLE_WINDOW = {
  from: "2026-09-01T12:00:00.000Z",
  to: "2026-11-30T12:00:00.000Z",
};

export const SAMPLE_FETCHED_AT = "2026-11-30T12:00:00.000Z";
const SAMPLE_NOW = new Date(SAMPLE_FETCHED_AT);

function levelForCount(count: number): ContributionLevel {
  if (count <= 0) return "NONE";
  if (count <= 2) return "FIRST_QUARTILE";
  if (count <= 5) return "SECOND_QUARTILE";
  if (count <= 9) return "THIRD_QUARTILE";
  return "FOURTH_QUARTILE";
}

export function buildSampleWeeks(countsByDay: number[]): ContributionWeek[] {
  const start = Date.parse("2025-12-01T00:00:00.000Z");
  const weeks: ContributionWeek[] = [];
  let currentDays: ContributionDay[] = [];

  for (let i = 0; i < countsByDay.length; i += 1) {
    const date = new Date(start + i * 86_400_000).toISOString().slice(0, 10);
    const count = countsByDay[i];
    currentDays.push({
      date,
      contributionCount: count,
      contributionLevel: levelForCount(count),
    });
    if (currentDays.length === 7 || i === countsByDay.length - 1) {
      weeks.push({ contributionDays: currentDays });
      currentDays = [];
    }
  }

  return weeks;
}

function buildSampleProfileData(options: {
  id: string;
  login: string;
  name: string;
  createdAt: string;
  followers: number;
  publicRepos: number;
  allTimePullRequests: number;
  allTimeIssues: number;
  yearlyIssues: number;
  contributedTo: number;
  commits90d: number;
  pullRequests90d: number;
  reviews90d: number;
  restrictedContributions90d: number;
  stars: number;
  counts: number[];
  repositories: RawFighterProfile["repositories"];
  repoLanguages: Array<Array<{ name: string; color: string | null; size: number }>>;
}): RawFighterProfile {
  const weeks = buildSampleWeeks(options.counts);
  const total = options.counts.reduce((sum, n) => sum + n, 0);
  const stats = computeContributionStats(weeks, total);
  const accountAge = computeAccountAge(options.createdAt, SAMPLE_NOW);
  const languages: LanguageStat[] = aggregateTopLanguages(
    options.repoLanguages.map((languagesList) => ({ languages: languagesList })),
  );

  const metrics: FighterMetrics = {
    yearlyContributions: stats.yearlyContributions,
    commits90d: options.commits90d,
    restrictedContributions90d: options.restrictedContributions90d,
    longestStreakDays: stats.longestStreak.days,
    currentStreakDays: stats.currentStreak.days,
    activeDays: stats.activeDays,
    allTimePullRequests: options.allTimePullRequests,
    pullRequests90d: options.pullRequests90d,
    reviews90d: options.reviews90d,
    allTimeIssues: options.allTimeIssues,
    stars: options.stars,
    publicRepos: options.publicRepos,
    followers: options.followers,
    contributedTo: options.contributedTo,
    accountAgeDays: accountAge.totalDays,
  };

  const telemetry: FighterTelemetry = {
    createdAt: options.createdAt,
    includesPrivateContributions: options.restrictedContributions90d > 0,
    accountAge,
    followers: options.followers,
    publicRepos: options.publicRepos,
    allTimePullRequests: options.allTimePullRequests,
    allTimeIssues: options.allTimeIssues,
    yearlyIssues: options.yearlyIssues,
    contributedTo: options.contributedTo,
    totalStarsEarned: options.stars,
    ...stats,
    languages,
    weeks,
  };

  return {
    id: options.id,
    login: options.login,
    name: options.name,
    avatarUrl: `https://avatars.githubusercontent.com/${options.login}`,
    url: `https://github.com/${options.login}`,
    metrics,
    repositories: options.repositories,
    telemetry,
  };
}

const ALICE_COUNTS = Array.from({ length: 365 }, (_, idx) =>
  idx % 4 === 0 ? 0 : (idx % 3) + 1,
);
const BOB_COUNTS = Array.from({ length: 365 }, (_, idx) =>
  idx % 3 === 0 ? 0 : (idx % 2) + 1,
);

export const SAMPLE_ALICE_RAW: RawFighterProfile = buildSampleProfileData({
  id: "MDQ6VXNlcjEwMQ==",
  login: "alice",
  name: "Alice Mercer",
  createdAt: "2019-04-12T10:00:00Z",
  followers: 412,
  publicRepos: 24,
  allTimePullRequests: 48,
  allTimeIssues: 22,
  yearlyIssues: 19,
  contributedTo: 12,
  commits90d: 80,
  pullRequests90d: 12,
  reviews90d: 8,
  restrictedContributions90d: 35,
  stars: 25,
  counts: ALICE_COUNTS,
  repositories: [
    {
      nameWithOwner: "alice/spark-grid",
      url: "https://github.com/alice/spark-grid",
      stargazerCount: 15,
      primaryLanguage: { name: "TypeScript", color: "#3178c6" },
    },
    {
      nameWithOwner: "alice/trace-cli",
      url: "https://github.com/alice/trace-cli",
      stargazerCount: 7,
      primaryLanguage: { name: "Go", color: "#00ADD8" },
    },
    {
      nameWithOwner: "alice/tiny-diff",
      url: "https://github.com/alice/tiny-diff",
      stargazerCount: 3,
      primaryLanguage: { name: "Rust", color: "#dea584" },
    },
  ],
  repoLanguages: [
    [
      { name: "TypeScript", color: "#3178c6", size: 70_000 },
      { name: "CSS", color: "#563d7c", size: 15_000 },
    ],
    [{ name: "Go", color: "#00ADD8", size: 10_000 }],
    [{ name: "Rust", color: "#dea584", size: 5_000 }],
  ],
});

export const SAMPLE_BOB_RAW: RawFighterProfile = buildSampleProfileData({
  id: "MDQ6VXNlcjEwMg==",
  login: "bob",
  name: "Bob Vance",
  createdAt: "2020-08-03T15:30:00Z",
  followers: 289,
  publicRepos: 17,
  allTimePullRequests: 32,
  allTimeIssues: 14,
  yearlyIssues: 14,
  contributedTo: 8,
  commits90d: 70,
  pullRequests90d: 7,
  reviews90d: 14,
  restrictedContributions90d: 0,
  stars: 25,
  counts: BOB_COUNTS,
  repositories: [
    {
      nameWithOwner: "bob/queue-kit",
      url: "https://github.com/bob/queue-kit",
      stargazerCount: 18,
      primaryLanguage: { name: "TypeScript", color: "#3178c6" },
    },
    {
      nameWithOwner: "bob/lint-fast",
      url: "https://github.com/bob/lint-fast",
      stargazerCount: 7,
      primaryLanguage: { name: "Python", color: "#3572A5" },
    },
  ],
  repoLanguages: [
    [{ name: "TypeScript", color: "#3178c6", size: 55_000 }],
    [{ name: "Python", color: "#3572A5", size: 45_000 }],
  ],
});

export const SAMPLE_ALICE_BOB_BATTLE: BattleSuccessResponse = scoreBattle(
  SAMPLE_ALICE_RAW,
  SAMPLE_BOB_RAW,
  {
    window: SAMPLE_WINDOW,
    fetchedAt: SAMPLE_FETCHED_AT,
  },
);

export function buildGraphQLUserNode(profile: RawFighterProfile) {
  const telemetry = profile.telemetry;
  const weeks = telemetry?.weeks ?? buildSampleWeeks(Array.from({ length: 365 }, () => 0));
  const languages = telemetry?.languages ?? [];

  return {
    id: profile.id,
    login: profile.login,
    name: profile.name,
    avatarUrl: profile.avatarUrl,
    url: profile.url,
    createdAt: telemetry?.createdAt ?? "2020-01-01T00:00:00Z",
    followers: {
      totalCount: profile.metrics.followers,
    },
    pullRequests: {
      totalCount: profile.metrics.allTimePullRequests,
    },
    issues: {
      totalCount: profile.metrics.allTimeIssues,
    },
    repositoriesContributedTo: {
      totalCount: profile.metrics.contributedTo,
    },
    contributionsCollection: {
      totalCommitContributions: profile.metrics.commits90d,
      totalPullRequestContributions: profile.metrics.pullRequests90d,
      totalPullRequestReviewContributions: profile.metrics.reviews90d,
      restrictedContributionsCount: profile.metrics.restrictedContributions90d,
    },
    yearlyContributions: {
      totalIssueContributions: telemetry?.yearlyIssues ?? 0,
      restrictedContributionsCount: profile.metrics.restrictedContributions90d,
      contributionCalendar: {
        totalContributions: profile.metrics.yearlyContributions,
        weeks,
      },
    },
    repositories: {
      totalCount: profile.metrics.publicRepos,
      nodes: profile.repositories.map((repo, idx) => ({
        nameWithOwner: repo.nameWithOwner,
        url: repo.url,
        stargazerCount: repo.stargazerCount,
        primaryLanguage: repo.primaryLanguage ?? null,
        languages: {
          edges:
            idx === 0
              ? languages.map((lang) => ({
                  size: lang.bytes,
                  node: { name: lang.name, color: lang.color },
                }))
              : [],
        },
      })),
    },
  };
}
