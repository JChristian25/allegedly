import { classifyFighterArchetype } from "./archetype";
import type {
  BattleErrorResponse,
  BattleMode,
  BattleSuccessResponse,
  BattleVerdict,
  RawFighterProfile,
  RoundKey,
  RoundOutcome,
  RoundResult,
  ScoredFighter,
} from "./types";

export const CONTRIBUTIONS_CAP_TENTHS = 300;
export const CONSISTENCY_CAP_TENTHS = 250;
export const COLLABORATION_CAP_TENTHS = 200;
export const REACH_CAP_TENTHS = 150;
export const TENURE_CAP_TENTHS = 100;
export const TOTAL_MAX_TENTHS = 1000;

export interface BattleModeConfig {
  id: BattleMode;
  label: string;
  shortLabel: string;
  description: string;
  caps: Record<RoundKey, number>;
}

const STANDARD_CAPS: Record<RoundKey, number> = {
  contributions: CONTRIBUTIONS_CAP_TENTHS,
  consistency: CONSISTENCY_CAP_TENTHS,
  collaboration: COLLABORATION_CAP_TENTHS,
  reach: REACH_CAP_TENTHS,
  tenure: TENURE_CAP_TENTHS,
};

export const BATTLE_MODE_CONFIGS: Record<BattleMode, BattleModeConfig> = {
  standard: {
    id: "standard",
    label: "Standard",
    shortLabel: "Standard",
    description: "Balanced 5-round arcade scoring across all stats",
    caps: STANDARD_CAPS,
  },
  grind: {
    id: "grind",
    label: "Grind Mode",
    shortLabel: "Grind",
    description: "Heavy weight on 1-year commits, streaks, and daily rhythm",
    caps: {
      contributions: 450,
      consistency: 350,
      collaboration: 100,
      reach: 50,
      tenure: 50,
    },
  },
  oss: {
    id: "oss",
    label: "OSS Legend",
    shortLabel: "OSS",
    description: "Favors pull requests, stars earned, followers, and OG tenure",
    caps: {
      contributions: 150,
      consistency: 100,
      collaboration: 300,
      reach: 300,
      tenure: 150,
    },
  },
};

export function parseBattleMode(
  raw: string | null | undefined,
): { ok: true; mode: BattleMode } | { ok: false; error: BattleErrorResponse } {
  if (raw === null || raw === undefined || raw.trim() === "") {
    return { ok: true, mode: "standard" };
  }
  const normalized = raw.trim().toLowerCase();
  if (normalized === "standard" || normalized === "grind" || normalized === "oss") {
    return { ok: true, mode: normalized };
  }
  return {
    ok: false,
    error: {
      code: "INVALID_INPUT",
      message: "Invalid battle mode. Choose standard, grind, or oss.",
    },
  };
}

/** Format integer tenths (e.g. 620) as a fixed one-decimal string ("62.0"). */
export function formatTenths(tenths: number): string {
  return (tenths / 10).toFixed(1);
}

/** Round 1: 0.05 * min(yearlyContributions, 600), in integer tenths (standard max 300 = 30.0). */
export function scoreContributionsTenths(yearlyContributions: number): number {
  const clamped = Math.min(Math.max(0, Math.floor(yearlyContributions)), 600);
  return Math.round(clamped * 0.5);
}

/** Round 2: 0.5 * min(longestStreakDays, 30) + 0.1 * min(activeDays, 100), in tenths (standard max 250 = 25.0). */
export function scoreConsistencyTenths(
  longestStreakDays: number,
  activeDays: number,
): number {
  const streakPart =
    5 * Math.min(Math.max(0, Math.floor(longestStreakDays)), 30);
  const activePart = Math.min(Math.max(0, Math.floor(activeDays)), 100);
  return streakPart + activePart;
}

/** Round 3: 0.25 * min(allTimePRs, 40) + 0.5 * min(reviews90d, 12) + 0.2 * min(allTimeIssues, 20), in tenths (standard max 200 = 20.0). */
export function scoreCollaborationTenths(
  allTimePullRequests: number,
  reviews90d: number,
  allTimeIssues: number,
): number {
  const prPart = Math.round(
    Math.min(Math.max(0, Math.floor(allTimePullRequests)), 40) * 2.5,
  );
  const reviewPart =
    5 * Math.min(Math.max(0, Math.floor(reviews90d)), 12);
  const issuePart =
    2 * Math.min(Math.max(0, Math.floor(allTimeIssues)), 20);
  return prPart + reviewPart + issuePart;
}

/** Round 4: sqrt(min(stars, 100)) + 0.15 * min(publicRepos, 20) + 0.2 * sqrt(min(followers, 100)), in tenths (standard max 150 = 15.0). */
export function scoreReachTenths(
  stars: number,
  publicRepos: number,
  followers: number,
): number {
  const starPart = Math.round(
    10 * Math.sqrt(Math.min(Math.max(0, Math.floor(stars)), 100)),
  );
  const repoPart = Math.round(
    Math.min(Math.max(0, Math.floor(publicRepos)), 20) * 1.5,
  );
  const followerPart = Math.round(
    2 * Math.sqrt(Math.min(Math.max(0, Math.floor(followers)), 100)),
  );
  return starPart + repoPart + followerPart;
}

/** Round 5: 1.0 * min(accountAgeYears, 10), in integer tenths (standard max 100 = 10.0). */
export function scoreTenureTenths(accountAgeDays: number): number {
  const years = Math.min(Math.max(0, accountAgeDays) / 365.25, 10);
  return Math.round(years * 10);
}

function scalePoints(
  baseTenths: number,
  standardCap: number,
  modeCap: number,
): number {
  if (modeCap === standardCap) return baseTenths;
  return Math.round((baseTenths / standardCap) * modeCap);
}

export function scoreFighter(
  fighter: RawFighterProfile,
  mode: BattleMode = "standard",
): ScoredFighter {
  const caps = BATTLE_MODE_CONFIGS[mode].caps;

  const baseContributions = scoreContributionsTenths(
    fighter.metrics.yearlyContributions,
  );
  const baseConsistency = scoreConsistencyTenths(
    fighter.metrics.longestStreakDays,
    fighter.metrics.activeDays,
  );
  const baseCollaboration = scoreCollaborationTenths(
    fighter.metrics.allTimePullRequests,
    fighter.metrics.reviews90d,
    fighter.metrics.allTimeIssues,
  );
  const baseReach = scoreReachTenths(
    fighter.metrics.stars,
    fighter.metrics.publicRepos,
    fighter.metrics.followers,
  );
  const baseTenure = scoreTenureTenths(fighter.metrics.accountAgeDays);

  const contributions = scalePoints(
    baseContributions,
    STANDARD_CAPS.contributions,
    caps.contributions,
  );
  const consistency = scalePoints(
    baseConsistency,
    STANDARD_CAPS.consistency,
    caps.consistency,
  );
  const collaboration = scalePoints(
    baseCollaboration,
    STANDARD_CAPS.collaboration,
    caps.collaboration,
  );
  const reach = scalePoints(baseReach, STANDARD_CAPS.reach, caps.reach);
  const tenure = scalePoints(baseTenure, STANDARD_CAPS.tenure, caps.tenure);

  const total = contributions + consistency + collaboration + reach + tenure;
  const points = {
    contributions,
    consistency,
    collaboration,
    reach,
    tenure,
    total,
  };

  return {
    ...fighter,
    points,
    archetype: classifyFighterArchetype(fighter, points, caps),
  };
}

function resolveOutcome(leftPoints: number, rightPoints: number): RoundOutcome {
  if (leftPoints > rightPoints) return "left";
  if (rightPoints > leftPoints) return "right";
  return "draw";
}

function buildVerdict(
  left: ScoredFighter,
  right: ScoredFighter,
  rounds: RoundResult[],
): BattleVerdict {
  const winner = resolveOutcome(left.points.total, right.points.total);
  const margin = Math.abs(left.points.total - right.points.total);

  if (winner === "draw") {
    return {
      winner: "draw",
      margin: 0,
      biggestEdgeRound: null,
      biggestEdgeLabel: null,
      biggestEdgeMargin: null,
      summary: `Draw — both fighters finished even at ${formatTenths(left.points.total)} points.`,
    };
  }

  let bestRound: RoundResult | null = null;
  let bestMargin = 0;

  for (const round of rounds) {
    const roundMargin =
      winner === "left"
        ? round.leftPoints - round.rightPoints
        : round.rightPoints - round.leftPoints;
    if (roundMargin > bestMargin) {
      bestMargin = roundMargin;
      bestRound = round;
    }
  }

  const winnerLogin = winner === "left" ? left.login : right.login;
  const edgeSuffix = bestRound
    ? ` Their biggest edge was ${bestRound.label} (+${formatTenths(bestMargin)}).`
    : "";

  return {
    winner,
    margin,
    biggestEdgeRound: bestRound?.key ?? null,
    biggestEdgeLabel: bestRound?.label ?? null,
    biggestEdgeMargin: bestRound ? bestMargin : null,
    summary: `@${winnerLogin} won by ${formatTenths(margin)} points.${edgeSuffix}`,
  };
}

export function scoreBattle(
  leftRaw: RawFighterProfile,
  rightRaw: RawFighterProfile,
  meta: { window: { from: string; to: string }; fetchedAt: string; mode?: BattleMode },
): BattleSuccessResponse {
  const mode = meta.mode ?? "standard";
  const caps = BATTLE_MODE_CONFIGS[mode].caps;
  const left = scoreFighter(leftRaw, mode);
  const right = scoreFighter(rightRaw, mode);

  const rounds: RoundResult[] = [
    {
      key: "contributions",
      label: "Contributions",
      maxPoints: caps.contributions,
      leftPoints: left.points.contributions,
      rightPoints: right.points.contributions,
      winner: resolveOutcome(
        left.points.contributions,
        right.points.contributions,
      ),
      margin: Math.abs(left.points.contributions - right.points.contributions),
    },
    {
      key: "consistency",
      label: "Streaks & Consistency",
      maxPoints: caps.consistency,
      leftPoints: left.points.consistency,
      rightPoints: right.points.consistency,
      winner: resolveOutcome(left.points.consistency, right.points.consistency),
      margin: Math.abs(left.points.consistency - right.points.consistency),
    },
    {
      key: "collaboration",
      label: "Collaboration",
      maxPoints: caps.collaboration,
      leftPoints: left.points.collaboration,
      rightPoints: right.points.collaboration,
      winner: resolveOutcome(
        left.points.collaboration,
        right.points.collaboration,
      ),
      margin: Math.abs(left.points.collaboration - right.points.collaboration),
    },
    {
      key: "reach",
      label: "Project Reach",
      maxPoints: caps.reach,
      leftPoints: left.points.reach,
      rightPoints: right.points.reach,
      winner: resolveOutcome(left.points.reach, right.points.reach),
      margin: Math.abs(left.points.reach - right.points.reach),
    },
    {
      key: "tenure",
      label: "Account Age",
      maxPoints: caps.tenure,
      leftPoints: left.points.tenure,
      rightPoints: right.points.tenure,
      winner: resolveOutcome(left.points.tenure, right.points.tenure),
      margin: Math.abs(left.points.tenure - right.points.tenure),
    },
  ];

  const verdict = buildVerdict(left, right, rounds);

  return {
    mode,
    fighters: { left, right },
    rounds,
    winner: verdict.winner,
    verdict,
    window: meta.window,
    fetchedAt: meta.fetchedAt,
  };
}
