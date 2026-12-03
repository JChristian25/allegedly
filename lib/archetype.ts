import type {
  FighterArchetype,
  FighterPoints,
  RawFighterProfile,
  RoundKey,
} from "./types";

const ROUND_KEYS: RoundKey[] = [
  "contributions",
  "consistency",
  "collaboration",
  "reach",
  "tenure",
];

/**
 * Assign an arcade fighter archetype title based on dominant round ratios
 * and raw GitHub profile traits. Pure and deterministic.
 */
export function classifyFighterArchetype(
  fighter: RawFighterProfile,
  points: FighterPoints,
  modeCaps: Record<RoundKey, number>,
): FighterArchetype {
  if (points.total >= 850) {
    return {
      id: "boss",
      title: "GitHub Boss",
      tagline: "Dominant across the board",
    };
  }

  if (points.total === 0) {
    return {
      id: "ghost",
      title: "Ghost Account",
      tagline: "Zero public signal detected",
    };
  }

  const ratios: Record<RoundKey, number> = {
    contributions:
      modeCaps.contributions > 0 ? points.contributions / modeCaps.contributions : 0,
    consistency:
      modeCaps.consistency > 0 ? points.consistency / modeCaps.consistency : 0,
    collaboration:
      modeCaps.collaboration > 0 ? points.collaboration / modeCaps.collaboration : 0,
    reach: modeCaps.reach > 0 ? points.reach / modeCaps.reach : 0,
    tenure: modeCaps.tenure > 0 ? points.tenure / modeCaps.tenure : 0,
  };

  let topKey: RoundKey = "contributions";
  let topRatio = -1;
  for (const key of ROUND_KEYS) {
    if (ratios[key] > topRatio) {
      topRatio = ratios[key];
      topKey = key;
    }
  }

  if (
    fighter.metrics.longestStreakDays >= 30 ||
    (topKey === "consistency" && ratios.consistency >= 0.6)
  ) {
    return {
      id: "streak-demon",
      title: "Streak Demon",
      tagline: "Relentless daily rhythm",
    };
  }

  const languages = fighter.telemetry?.languages ?? [];
  if (
    languages.length >= 5 &&
    (languages[0]?.percentage ?? 100) < 55 &&
    fighter.metrics.publicRepos >= 8
  ) {
    return {
      id: "polyglot",
      title: "Polyglot Architect",
      tagline: "Fluent across the stack",
    };
  }

  if (
    topKey === "collaboration" ||
    (fighter.metrics.allTimePullRequests >= 30 && ratios.collaboration >= 0.5)
  ) {
    return {
      id: "pr-machine",
      title: "PR Machine",
      tagline: "Shipping & reviewing nonstop",
    };
  }

  if (
    topKey === "reach" ||
    fighter.metrics.stars >= 50 ||
    fighter.metrics.followers >= 100
  ) {
    return {
      id: "star-magnet",
      title: "Star Magnet",
      tagline: "Open-source gravity well",
    };
  }

  if (topKey === "tenure" && fighter.metrics.accountAgeDays >= 365 * 5) {
    return {
      id: "og",
      title: "Open Source OG",
      tagline: "Battle-tested GitHub veteran",
    };
  }

  if (topKey === "contributions" && ratios.contributions >= 0.35) {
    return {
      id: "commit-crusher",
      title: "Commit Crusher",
      tagline: "High-volume code output",
    };
  }

  return {
    id: "challenger",
    title: "Rising Challenger",
    tagline: "Building momentum on GitHub",
  };
}
