import { describe, expect, it } from "vitest";
import { classifyFighterArchetype } from "@/lib/archetype";
import { SAMPLE_ALICE_RAW, SAMPLE_FETCHED_AT, SAMPLE_WINDOW } from "@/lib/fixtures";
import {
  BATTLE_MODE_CONFIGS,
  parseBattleMode,
  scoreBattle,
  scoreFighter,
} from "@/lib/scoring";
import type { FighterMetrics, RawFighterProfile } from "@/lib/types";

function makeFighter(
  login: string,
  overrides: Partial<FighterMetrics> = {},
  languages: Array<{ name: string; color: string | null; bytes: number; percentage: number }> = [],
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
    telemetry: {
      ...SAMPLE_ALICE_RAW.telemetry!,
      languages,
    },
  };
}

describe("classifyFighterArchetype", () => {
  it("classifies GitHub Boss, Ghost Account, Streak Demon, Polyglot Architect, PR Machine, Star Magnet, and Open Source OG", () => {
    const caps = BATTLE_MODE_CONFIGS.standard.caps;

    const boss = makeFighter("Boss", {
      yearlyContributions: 1000,
      longestStreakDays: 60,
      activeDays: 200,
      allTimePullRequests: 60,
      reviews90d: 15,
      allTimeIssues: 30,
      stars: 200,
      publicRepos: 25,
      followers: 500,
      accountAgeDays: 4000,
    });
    expect(scoreFighter(boss).archetype.title).toBe("GitHub Boss");

    const ghost = makeFighter("Ghost");
    expect(scoreFighter(ghost).archetype.title).toBe("Ghost Account");

    const streakDemon = makeFighter("Streaker", {
      yearlyContributions: 120,
      longestStreakDays: 35,
      activeDays: 80,
    });
    expect(scoreFighter(streakDemon).archetype.title).toBe("Streak Demon");

    const polyglot = makeFighter(
      "Poly",
      {
        yearlyContributions: 120,
        longestStreakDays: 10,
        activeDays: 40,
        publicRepos: 12,
      },
      [
        { name: "TypeScript", color: "#3178c6", bytes: 40, percentage: 40 },
        { name: "Go", color: "#00ADD8", bytes: 20, percentage: 20 },
        { name: "Python", color: "#3572A5", bytes: 15, percentage: 15 },
        { name: "Rust", color: "#dea584", bytes: 15, percentage: 15 },
        { name: "CSS", color: "#563d7c", bytes: 10, percentage: 10 },
      ],
    );
    expect(scoreFighter(polyglot).archetype.title).toBe("Polyglot Architect");

    const prMachine = makeFighter("PRKing", {
      allTimePullRequests: 40,
      reviews90d: 10,
      allTimeIssues: 12,
    });
    expect(scoreFighter(prMachine).archetype.title).toBe("PR Machine");

    const starMagnet = makeFighter("Starry", {
      stars: 90,
      followers: 150,
      publicRepos: 10,
    });
    expect(scoreFighter(starMagnet).archetype.title).toBe("Star Magnet");

    const og = makeFighter("Veteran", {
      accountAgeDays: 365 * 8,
    });
    expect(scoreFighter(og).archetype.title).toBe("Open Source OG");

    const crusher = makeFighter("Crusher", {
      yearlyContributions: 400,
    });
    expect(
      classifyFighterArchetype(crusher, scoreFighter(crusher).points, caps).title,
    ).toBe("Commit Crusher");
  });
});

describe("Battle modes & scaling", () => {
  it("validates valid and invalid battle mode parameters", () => {
    expect(parseBattleMode(null)).toEqual({ ok: true, mode: "standard" });
    expect(parseBattleMode("")).toEqual({ ok: true, mode: "standard" });
    expect(parseBattleMode("GRIND")).toEqual({ ok: true, mode: "grind" });
    expect(parseBattleMode("oss")).toEqual({ ok: true, mode: "oss" });
    expect(parseBattleMode("turbo").ok).toBe(false);
  });

  it("caps maxed inputs at 100.0 and zeroed inputs at 0.0 across all 3 modes", () => {
    const maxed = makeFighter("Maxed", {
      yearlyContributions: 1200,
      longestStreakDays: 60,
      activeDays: 200,
      allTimePullRequests: 80,
      reviews90d: 30,
      allTimeIssues: 50,
      stars: 1000,
      publicRepos: 40,
      followers: 500,
      accountAgeDays: 4500,
    });
    const zeroed = makeFighter("Zeroed");

    for (const mode of ["standard", "grind", "oss"] as const) {
      const battle = scoreBattle(maxed, zeroed, {
        window: SAMPLE_WINDOW,
        fetchedAt: SAMPLE_FETCHED_AT,
        mode,
      });
      expect(battle.mode).toBe(mode);
      expect(battle.fighters.left.points.total).toBe(1000);
      expect(battle.fighters.right.points.total).toBe(0);
    }
  });

  it("shifts outcomes appropriately between Grind Mode and OSS Legend mode", () => {
    const grinder = makeFighter("Grinder", {
      yearlyContributions: 600,
      longestStreakDays: 30,
      activeDays: 100,
    });
    const ossLegend = makeFighter("Legend", {
      allTimePullRequests: 40,
      reviews90d: 12,
      allTimeIssues: 20,
      stars: 100,
      publicRepos: 20,
      followers: 100,
      accountAgeDays: 3653,
    });

    const grindBattle = scoreBattle(grinder, ossLegend, {
      window: SAMPLE_WINDOW,
      fetchedAt: SAMPLE_FETCHED_AT,
      mode: "grind",
    });
    expect(grindBattle.winner).toBe("left");

    const ossBattle = scoreBattle(grinder, ossLegend, {
      window: SAMPLE_WINDOW,
      fetchedAt: SAMPLE_FETCHED_AT,
      mode: "oss",
    });
    expect(ossBattle.winner).toBe("right");
  });
});
