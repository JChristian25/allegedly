import { describe, expect, it } from "vitest";
import {
  SAMPLE_ALICE_BOB_BATTLE,
  SAMPLE_ALICE_RAW,
  SAMPLE_BOB_RAW,
  SAMPLE_FETCHED_AT,
  SAMPLE_WINDOW,
} from "@/lib/fixtures";
import { formatTenths, scoreBattle } from "@/lib/scoring";
import type { FighterMetrics, RawFighterProfile } from "@/lib/types";

function makeFighter(
  login: string,
  overrides: Partial<FighterMetrics> = {},
): RawFighterProfile {
  return {
    id: `id-${login}`,
    login,
    name: login,
    avatarUrl: `https://avatars.githubusercontent.com/${login}`,
    url: `https://github.com/${login}`,
    metrics: {
      yearlyContributions: 0,
      commits90d: 0,
      restrictedContributions90d: 0,
      longestStreakDays: 0,
      currentStreakDays: 0,
      activeDays: 0,
      allTimePullRequests: 0,
      pullRequests90d: 0,
      reviews90d: 0,
      allTimeIssues: 0,
      stars: 0,
      publicRepos: 0,
      followers: 0,
      contributedTo: 0,
      accountAgeDays: 0,
      ...overrides,
    },
    repositories: [],
  };
}

describe("scoreBattle (5-round 100-point rules)", () => {
  it("scores all 5 rounds consistently on the sample fixture", () => {
    const battle = SAMPLE_ALICE_BOB_BATTLE;

    expect(battle.rounds.map((r) => r.key)).toEqual([
      "contributions",
      "consistency",
      "collaboration",
      "reach",
      "tenure",
    ]);
    expect(battle.fighters.left.points.total).toBeGreaterThan(
      battle.fighters.right.points.total,
    );
    expect(battle.winner).toBe("left");
    expect(battle.verdict.summary).toContain("@alice won by ");
    expect(battle.verdict.summary).toContain("Their biggest edge was ");
  });

  it("caps inputs above all thresholds at exactly 100.0 points", () => {
    const maxed = makeFighter("Maxed", {
      yearlyContributions: 2500,
      longestStreakDays: 90,
      activeDays: 365,
      allTimePullRequests: 150,
      reviews90d: 40,
      allTimeIssues: 80,
      stars: 5000,
      publicRepos: 100,
      followers: 10000,
      accountAgeDays: 5000,
    });
    const zeroed = makeFighter("Zeroed");

    const battle = scoreBattle(maxed, zeroed, {
      window: SAMPLE_WINDOW,
      fetchedAt: SAMPLE_FETCHED_AT,
    });

    expect(battle.fighters.left.points).toEqual({
      contributions: 300,
      consistency: 250,
      collaboration: 200,
      reach: 150,
      tenure: 100,
      total: 1000,
    });
    expect(formatTenths(battle.fighters.left.points.total)).toBe("100.0");
    expect(battle.fighters.right.points.total).toBe(0);
    expect(battle.winner).toBe("left");
  });

  it("scores 0.0 and draws when both fighters have zero metrics", () => {
    const left = makeFighter("zeroOne");
    const right = makeFighter("zeroTwo");

    const battle = scoreBattle(left, right, {
      window: SAMPLE_WINDOW,
      fetchedAt: SAMPLE_FETCHED_AT,
    });

    expect(battle.fighters.left.points.total).toBe(0);
    expect(battle.fighters.right.points.total).toBe(0);
    expect(battle.winner).toBe("draw");
    expect(battle.verdict.summary).toContain("0.0 points");
  });

  it("produces a draw on equal totals regardless of how many rounds each fighter won", () => {
    // Left wins Contributions (30.0 vs 0.0), Consistency (10.0 vs 0.0) => 40.0 (2 rounds)
    // Right wins Collaboration (20.0 vs 0.0), Reach (10.0 vs 0.0), Account Age (10.0 vs 0.0) => 40.0 (3 rounds)
    const left = makeFighter("TwoRounds", {
      yearlyContributions: 600, // 300
      longestStreakDays: 20, // 100
    });
    const right = makeFighter("ThreeRounds", {
      allTimePullRequests: 40, // 100
      reviews90d: 12, // 60
      allTimeIssues: 20, // 40 => collab 200
      stars: 100, // 100 => reach 100
      accountAgeDays: 3653, // 100 => tenure 100
    });

    const battle = scoreBattle(left, right, {
      window: SAMPLE_WINDOW,
      fetchedAt: SAMPLE_FETCHED_AT,
    });

    expect(battle.rounds.map((r) => r.winner)).toEqual([
      "left",
      "left",
      "right",
      "right",
      "right",
    ]);
    expect(battle.fighters.left.points.total).toBe(400);
    expect(battle.fighters.right.points.total).toBe(400);
    expect(battle.winner).toBe("draw");
  });

  it("breaks equal positive round-margin ties in round order", () => {
    // Left leads Contributions (+10.0) and Account Age (+10.0) -> Contributions wins tie-breaker
    const left = makeFighter("ContribFirst", {
      yearlyContributions: 200, // 100
      accountAgeDays: 3653, // 100
    });
    const right = makeFighter("Opponent");

    const battle = scoreBattle(left, right, {
      window: SAMPLE_WINDOW,
      fetchedAt: SAMPLE_FETCHED_AT,
    });

    expect(battle.verdict.biggestEdgeRound).toBe("contributions");
    expect(battle.verdict.summary).toBe(
      "@ContribFirst won by 20.0 points. Their biggest edge was Contributions (+10.0).",
    );
  });

  it("swapping fighters swaps sides without changing scores or the winning account", () => {
    const normal = SAMPLE_ALICE_BOB_BATTLE;
    const swapped = scoreBattle(SAMPLE_BOB_RAW, SAMPLE_ALICE_RAW, {
      window: SAMPLE_WINDOW,
      fetchedAt: SAMPLE_FETCHED_AT,
    });

    expect(normal.winner).toBe("left");
    expect(swapped.winner).toBe("right");
    expect(swapped.fighters.right.points).toEqual(normal.fighters.left.points);
    expect(swapped.fighters.left.points).toEqual(normal.fighters.right.points);
    expect(swapped.verdict.summary).toBe(normal.verdict.summary);
  });
});
