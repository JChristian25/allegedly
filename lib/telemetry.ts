import type {
  AccountAgeInfo,
  ContributionDay,
  ContributionLevel,
  ContributionWeek,
  LanguageStat,
  PeakDayInfo,
  StreakInfo,
} from "./types";

const DAY_MS = 86_400_000;

export interface ComputedContributionStats {
  yearlyContributions: number;
  activeDays: number;
  totalDays: number;
  dailyAverage: number;
  longestStreak: StreakInfo;
  currentStreak: StreakInfo;
  peakDay: PeakDayInfo;
}

/**
 * Compute streaks, active days, peak day, and daily average purely from
 * sorted GitHub contribution calendar days.
 */
export function computeContributionStats(
  weeks: ContributionWeek[],
  totalContributions: number,
): ComputedContributionStats {
  const days: ContributionDay[] = weeks
    .flatMap((week) => week.contributionDays)
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date));

  const totalDays = days.length;
  if (totalDays === 0) {
    return {
      yearlyContributions: totalContributions,
      activeDays: 0,
      totalDays: 0,
      dailyAverage: 0,
      longestStreak: { days: 0, startDate: null, endDate: null },
      currentStreak: { days: 0, startDate: null, endDate: null },
      peakDay: { count: 0, date: null },
    };
  }

  let activeDays = 0;
  let longestStreak: StreakInfo = { days: 0, startDate: null, endDate: null };
  let runDays = 0;
  let runStart: string | null = null;
  let peakDay: PeakDayInfo = { count: 0, date: null };

  for (const day of days) {
    if (day.contributionCount > 0) {
      activeDays += 1;
      if (runDays === 0) {
        runStart = day.date;
      }
      runDays += 1;
      if (runDays >= longestStreak.days) {
        longestStreak = {
          days: runDays,
          startDate: runStart,
          endDate: day.date,
        };
      }
    } else {
      runDays = 0;
      runStart = null;
    }

    if (day.contributionCount > peakDay.count) {
      peakDay = { count: day.contributionCount, date: day.date };
    }
  }

  const currentStreak = computeCurrentStreak(days);
  const dailyAverage = Math.round((totalContributions / totalDays) * 10) / 10;

  return {
    yearlyContributions: totalContributions,
    activeDays,
    totalDays,
    dailyAverage,
    longestStreak,
    currentStreak,
    peakDay,
  };
}

function computeCurrentStreak(days: ContributionDay[]): StreakInfo {
  if (days.length === 0) {
    return { days: 0, startDate: null, endDate: null };
  }

  let endIndex = days.length - 1;
  // Allow today's UTC day to still be 0 if yesterday has active contributions.
  if (days[endIndex].contributionCount === 0) {
    if (days.length >= 2 && days[endIndex - 1].contributionCount > 0) {
      endIndex -= 1;
    } else {
      return { days: 0, startDate: null, endDate: null };
    }
  }

  let startIndex = endIndex;
  while (startIndex > 0 && days[startIndex - 1].contributionCount > 0) {
    startIndex -= 1;
  }

  return {
    days: endIndex - startIndex + 1,
    startDate: days[startIndex].date,
    endDate: days[endIndex].date,
  };
}

export function computeAccountAge(
  createdAtIso: string,
  now: Date = new Date(),
): AccountAgeInfo {
  const createdMs = Date.parse(createdAtIso);
  if (!Number.isFinite(createdMs)) {
    return {
      createdAt: createdAtIso,
      totalDays: 0,
      years: 0,
      months: 0,
      joinedYear: now.getUTCFullYear(),
      label: "0d",
    };
  }

  const totalDays = Math.max(0, Math.floor((now.getTime() - createdMs) / DAY_MS));
  const years = Math.floor(totalDays / 365.25);
  const months = Math.min(
    11,
    Math.max(0, Math.floor((totalDays % 365.25) / 30.4375)),
  );
  const joinedYear = new Date(createdMs).getUTCFullYear();
  const label =
    years >= 1
      ? `${years}y ${months}m`
      : months >= 1
        ? `${months}m`
        : `${totalDays}d`;

  return {
    createdAt: createdAtIso,
    totalDays,
    years,
    months,
    joinedYear,
    label,
  };
}

export interface RepoLanguageInput {
  languages?: Array<{ name: string; color: string | null; size: number }>;
}

export function aggregateTopLanguages(
  repos: RepoLanguageInput[],
  limit: number = 8,
): LanguageStat[] {
  const totals = new Map<string, { bytes: number; color: string | null }>();

  for (const repo of repos) {
    for (const lang of repo.languages ?? []) {
      if (!lang.name || !Number.isFinite(lang.size) || lang.size <= 0) {
        continue;
      }
      const existing = totals.get(lang.name);
      if (existing) {
        existing.bytes += lang.size;
        if (!existing.color && lang.color) {
          existing.color = lang.color;
        }
      } else {
        totals.set(lang.name, { bytes: lang.size, color: lang.color });
      }
    }
  }

  const totalBytes = Array.from(totals.values()).reduce(
    (sum, item) => sum + item.bytes,
    0,
  );

  if (totalBytes <= 0) {
    return [];
  }

  return Array.from(totals.entries())
    .sort((a, b) => b[1].bytes - a[1].bytes || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([name, entry]) => ({
      name,
      color: entry.color,
      bytes: entry.bytes,
      percentage: Math.round((entry.bytes / totalBytes) * 10_000) / 100,
    }));
}

const CONTRIBS_LEVEL_MAP: Record<number, ContributionLevel> = {
  0: "NONE",
  1: "FIRST_QUARTILE",
  2: "SECOND_QUARTILE",
  3: "THIRD_QUARTILE",
  4: "FOURTH_QUARTILE",
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export interface ParsedPublicContribs {
  totalContributions: number;
  includesPrivateContributions: boolean;
  weeks: ContributionWeek[];
}

/**
 * Parse GitHub's public `/{login}.contribs` v2 JSON payload used on profile pages
 * (which can include anonymized private & org contribution counts when enabled).
 */
export function parsePublicContribsCalendar(
  raw: unknown,
): ParsedPublicContribs | null {
  if (!isRecord(raw)) return null;

  const totalContributions = raw.total_contributions;
  if (
    typeof totalContributions !== "number" ||
    !Number.isInteger(totalContributions) ||
    totalContributions < 0
  ) {
    return null;
  }

  if (!Array.isArray(raw.weeks) || raw.weeks.length === 0) {
    return null;
  }

  const weeks: ContributionWeek[] = [];

  for (const rawWeek of raw.weeks) {
    if (
      !isRecord(rawWeek) ||
      typeof rawWeek.first_day !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(rawWeek.first_day) ||
      !Array.isArray(rawWeek.contribution_days) ||
      rawWeek.contribution_days.length === 0
    ) {
      return null;
    }

    const firstDayMs = Date.parse(`${rawWeek.first_day}T00:00:00Z`);
    if (!Number.isFinite(firstDayMs)) {
      return null;
    }

    const firstEntry = rawWeek.contribution_days[0];
    if (
      !isRecord(firstEntry) ||
      typeof firstEntry.weekday !== "number" ||
      !Number.isInteger(firstEntry.weekday)
    ) {
      return null;
    }
    const baseWeekday = firstEntry.weekday;

    const days: ContributionDay[] = [];
    for (const rawDay of rawWeek.contribution_days) {
      if (
        !isRecord(rawDay) ||
        typeof rawDay.weekday !== "number" ||
        !Number.isInteger(rawDay.weekday) ||
        typeof rawDay.count !== "number" ||
        !Number.isInteger(rawDay.count) ||
        rawDay.count < 0 ||
        typeof rawDay.level !== "number" ||
        !(rawDay.level in CONTRIBS_LEVEL_MAP)
      ) {
        return null;
      }

      const offsetDays = rawDay.weekday - baseWeekday;
      if (offsetDays < 0 || offsetDays > 6) {
        return null;
      }

      const date = new Date(firstDayMs + offsetDays * DAY_MS)
        .toISOString()
        .slice(0, 10);

      days.push({
        date,
        contributionCount: rawDay.count,
        contributionLevel: CONTRIBS_LEVEL_MAP[rawDay.level],
      });
    }

    weeks.push({ contributionDays: days });
  }

  return {
    totalContributions,
    includesPrivateContributions: Boolean(raw.private_contributions_included),
    weeks,
  };
}
