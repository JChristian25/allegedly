export type BattleSide = "left" | "right";

export type RoundOutcome = BattleSide | "draw";

export type RoundKey =
  | "contributions"
  | "consistency"
  | "collaboration"
  | "reach"
  | "tenure";

export type BattleMode = "standard" | "grind" | "oss";

export interface FighterArchetype {
  id: string;
  title: string;
  tagline: string;
}

export type ContributionLevel =
  | "NONE"
  | "FIRST_QUARTILE"
  | "SECOND_QUARTILE"
  | "THIRD_QUARTILE"
  | "FOURTH_QUARTILE";

export interface ContributionDay {
  date: string;
  contributionCount: number;
  contributionLevel: ContributionLevel;
}

export interface ContributionWeek {
  contributionDays: ContributionDay[];
}

export interface StreakInfo {
  days: number;
  startDate: string | null;
  endDate: string | null;
}

export interface PeakDayInfo {
  count: number;
  date: string | null;
}

export interface LanguageStat {
  name: string;
  color: string | null;
  bytes: number;
  percentage: number;
}

export interface AccountAgeInfo {
  createdAt: string;
  totalDays: number;
  years: number;
  months: number;
  joinedYear: number;
  label: string;
}

export interface FighterTelemetry {
  createdAt: string;
  includesPrivateContributions: boolean;
  accountAge: AccountAgeInfo;
  followers: number;
  publicRepos: number;
  allTimePullRequests: number;
  allTimeIssues: number;
  yearlyIssues: number;
  contributedTo: number;
  totalStarsEarned: number;
  yearlyContributions: number;
  activeDays: number;
  totalDays: number;
  dailyAverage: number;
  longestStreak: StreakInfo;
  currentStreak: StreakInfo;
  peakDay: PeakDayInfo;
  languages: LanguageStat[];
  weeks: ContributionWeek[];
}

export interface EligibleRepo {
  nameWithOwner: string;
  url: string;
  stargazerCount: number;
  primaryLanguage?: {
    name: string;
    color: string | null;
  } | null;
}

export interface FighterMetrics {
  yearlyContributions: number;
  commits90d: number;
  restrictedContributions90d: number;
  longestStreakDays: number;
  currentStreakDays: number;
  activeDays: number;
  allTimePullRequests: number;
  pullRequests90d: number;
  reviews90d: number;
  allTimeIssues: number;
  stars: number;
  publicRepos: number;
  followers: number;
  contributedTo: number;
  accountAgeDays: number;
}

/**
 * Points are stored as integer tenths (e.g. 300 === 30.0 points)
 * so comparisons and sums remain exact across board and verdict.
 */
export interface FighterPoints {
  contributions: number;
  consistency: number;
  collaboration: number;
  reach: number;
  tenure: number;
  total: number;
}

export interface RawFighterProfile {
  id: string;
  login: string;
  name: string | null;
  avatarUrl: string;
  url: string;
  metrics: FighterMetrics;
  repositories: EligibleRepo[];
  telemetry?: FighterTelemetry;
}

export interface ScoredFighter extends RawFighterProfile {
  points: FighterPoints;
  archetype: FighterArchetype;
}

export interface RoundResult {
  key: RoundKey;
  label: string;
  maxPoints: number;
  leftPoints: number;
  rightPoints: number;
  winner: RoundOutcome;
  margin: number;
}

export interface BattleVerdict {
  winner: RoundOutcome;
  margin: number;
  biggestEdgeRound: RoundKey | null;
  biggestEdgeLabel: string | null;
  biggestEdgeMargin: number | null;
  summary: string;
}

export interface BattleWindow {
  from: string;
  to: string;
}

export interface BattleSuccessResponse {
  mode: BattleMode;
  fighters: {
    left: ScoredFighter;
    right: ScoredFighter;
  };
  rounds: RoundResult[];
  winner: RoundOutcome;
  verdict: BattleVerdict;
  window: BattleWindow;
  fetchedAt: string;
}

export type BattleErrorCode =
  | "INVALID_INPUT"
  | "PROFILE_NOT_FOUND"
  | "RATE_LIMITED"
  | "GITHUB_UNAVAILABLE"
  | "NOT_CONFIGURED";

export interface BattleErrorResponse {
  code: BattleErrorCode;
  message: string;
  side?: BattleSide | "both";
  retryAfterSeconds?: number;
}
