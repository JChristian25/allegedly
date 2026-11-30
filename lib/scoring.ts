import type {
  BattleVerdict,
  BattleSuccessResponse,
  RawFighterProfile,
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

/** Format integer tenths (e.g. 620) as a fixed one-decimal string ("62.0"). */
export function formatTenths(tenths: number): string {
  return (tenths / 10).toFixed(1);
}

/** Round 1: 0.05 * min(yearlyContributions, 600), in integer tenths (max 300 = 30.0). */
export function scoreContributionsTenths(yearlyContributions: number): number {
  const clamped = Math.min(Math.max(0, Math.floor(yearlyContributions)), 600);
  return Math.round(clamped * 0.5);
}

/** Round 2: 0.5 * min(longestStreakDays, 30) + 0.1 * min(activeDays, 100), in tenths (max 250 = 25.0). */
export function scoreConsistencyTenths(
  longestStreakDays: number,
  activeDays: number,
): number {
  const streakPart =
    5 * Math.min(Math.max(0, Math.floor(longestStreakDays)), 30);
  const activePart = Math.min(Math.max(0, Math.floor(activeDays)), 100);
  return streakPart + activePart;
}

/** Round 3: 0.25 * min(allTimePRs, 40) + 0.5 * min(reviews90d, 12) + 0.2 * min(allTimeIssues, 20), in tenths (max 200 = 20.0). */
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

/** Round 4: sqrt(min(stars, 100)) + 0.15 * min(publicRepos, 20) + 0.2 * sqrt(min(followers, 100)), in tenths (max 150 = 15.0). */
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

/** Round 5: 1.0 * min(accountAgeYears, 10), in integer tenths (max 100 = 10.0). */
export function scoreTenureTenths(accountAgeDays: number): number {
  const years = Math.min(Math.max(0, accountAgeDays) / 365.25, 10);
  return Math.round(years * 10);
}

export function scoreFighter(fighter: RawFighterProfile): ScoredFighter {
  const contributions = scoreContributionsTenths(
    fighter.metrics.yearlyContributions,
  );
  const consistency = scoreConsistencyTenths(
    fighter.metrics.longestStreakDays,
    fighter.metrics.activeDays,
  );
  const collaboration = scoreCollaborationTenths(
    fighter.metrics.allTimePullRequests,
    fighter.metrics.reviews90d,
    fighter.metrics.allTimeIssues,
  );
  const reach = scoreReachTenths(
    fighter.metrics.stars,
    fighter.metrics.publicRepos,
    fighter.metrics.followers,
  );
  const tenure = scoreTenureTenths(fighter.metrics.accountAgeDays);

  const total = contributions + consistency + collaboration + reach + tenure;

  return {
    ...fighter,
    points: {
      contributions,
      consistency,
      collaboration,
      reach,
      tenure,
      total,
    },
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
  meta: { window: { from: string; to: string }; fetchedAt: string },
): BattleSuccessResponse {
  const left = scoreFighter(leftRaw);
  const right = scoreFighter(rightRaw);

  const rounds: RoundResult[] = [
    {
      key: "contributions",
      label: "Contributions",
      maxPoints: CONTRIBUTIONS_CAP_TENTHS,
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
      maxPoints: CONSISTENCY_CAP_TENTHS,
      leftPoints: left.points.consistency,
      rightPoints: right.points.consistency,
      winner: resolveOutcome(left.points.consistency, right.points.consistency),
      margin: Math.abs(left.points.consistency - right.points.consistency),
    },
    {
      key: "collaboration",
      label: "Collaboration",
      maxPoints: COLLABORATION_CAP_TENTHS,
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
      maxPoints: REACH_CAP_TENTHS,
      leftPoints: left.points.reach,
      rightPoints: right.points.reach,
      winner: resolveOutcome(left.points.reach, right.points.reach),
      margin: Math.abs(left.points.reach - right.points.reach),
    },
    {
      key: "tenure",
      label: "Account Age",
      maxPoints: TENURE_CAP_TENTHS,
      leftPoints: left.points.tenure,
      rightPoints: right.points.tenure,
      winner: resolveOutcome(left.points.tenure, right.points.tenure),
      margin: Math.abs(left.points.tenure - right.points.tenure),
    },
  ];

  const verdict = buildVerdict(left, right, rounds);

  return {
    fighters: { left, right },
    rounds,
    winner: verdict.winner,
    verdict,
    window: meta.window,
    fetchedAt: meta.fetchedAt,
  };
}
