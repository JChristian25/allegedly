import { describe, expect, it } from "vitest";
import { buildSampleWeeks } from "@/lib/fixtures";
import {
  aggregateTopLanguages,
  computeAccountAge,
  computeContributionStats,
  parsePublicContribsCalendar,
} from "@/lib/telemetry";

describe("computeContributionStats", () => {
  it("computes longest streak, current streak, active days, peak day, and daily average", () => {
    const weeks = buildSampleWeeks([1, 2, 3, 0, 4, 5, 0, 2, 7, 1]);
    const stats = computeContributionStats(weeks, 25);

    expect(stats.yearlyContributions).toBe(25);
    expect(stats.activeDays).toBe(8);
    expect(stats.totalDays).toBe(10);
    expect(stats.dailyAverage).toBe(2.5);
    expect(stats.peakDay).toEqual({ count: 7, date: "2025-12-09" });
    expect(stats.longestStreak).toEqual({
      days: 3,
      startDate: "2025-12-08",
      endDate: "2025-12-10",
    });
    expect(stats.currentStreak).toEqual({
      days: 3,
      startDate: "2025-12-08",
      endDate: "2025-12-10",
    });
  });

  it("preserves current streak when only the latest UTC day is still at 0", () => {
    const weeks = buildSampleWeeks([0, 0, 2, 4, 1, 0]);
    const stats = computeContributionStats(weeks, 7);

    expect(stats.longestStreak).toEqual({
      days: 3,
      startDate: "2025-12-03",
      endDate: "2025-12-05",
    });
    expect(stats.currentStreak).toEqual({
      days: 3,
      startDate: "2025-12-03",
      endDate: "2025-12-05",
    });
  });

  it("resets current streak to 0 when both today and yesterday have 0 contributions", () => {
    const weeks = buildSampleWeeks([5, 4, 3, 2, 0, 0]);
    const stats = computeContributionStats(weeks, 14);

    expect(stats.longestStreak).toEqual({
      days: 4,
      startDate: "2025-12-01",
      endDate: "2025-12-04",
    });
    expect(stats.currentStreak).toEqual({
      days: 0,
      startDate: null,
      endDate: null,
    });
  });

  it("returns zeroed stats cleanly when all days are zero or empty", () => {
    const zeroWeeks = buildSampleWeeks([0, 0, 0, 0]);
    const zeroStats = computeContributionStats(zeroWeeks, 0);

    expect(zeroStats).toEqual({
      yearlyContributions: 0,
      activeDays: 0,
      totalDays: 4,
      dailyAverage: 0,
      longestStreak: { days: 0, startDate: null, endDate: null },
      currentStreak: { days: 0, startDate: null, endDate: null },
      peakDay: { count: 0, date: null },
    });

    const emptyStats = computeContributionStats([], 0);
    expect(emptyStats.totalDays).toBe(0);
    expect(emptyStats.dailyAverage).toBe(0);
  });
});

describe("computeAccountAge", () => {
  it("computes account age years, months, days, and join year", () => {
    const now = new Date("2026-11-30T12:00:00.000Z");
    const age = computeAccountAge("2018-05-11T12:12:06Z", now);

    expect(age.joinedYear).toBe(2018);
    expect(age.years).toBe(8);
    expect(age.months).toBe(6);
    expect(age.label).toBe("8y 6m");
    expect(age.totalDays).toBeGreaterThan(3100);
  });
});

describe("aggregateTopLanguages", () => {
  it("sums byte sizes across repos, computes percentages, and returns top languages sorted", () => {
    const langs = aggregateTopLanguages([
      {
        languages: [
          { name: "JavaScript", color: "#f1e05a", size: 7000 },
          { name: "CSS", color: "#563d7c", size: 1500 },
        ],
      },
      {
        languages: [
          { name: "JavaScript", color: "#f1e05a", size: 1000 },
          { name: "Python", color: "#3572A5", size: 500 },
        ],
      },
    ]);

    expect(langs).toEqual([
      { name: "JavaScript", color: "#f1e05a", bytes: 8000, percentage: 80 },
      { name: "CSS", color: "#563d7c", bytes: 1500, percentage: 15 },
      { name: "Python", color: "#3572A5", bytes: 500, percentage: 5 },
    ]);
  });
});

describe("parsePublicContribsCalendar", () => {
  it("parses GitHub .contribs v2 JSON and preserves private flag and day dates", () => {
    const parsed = parsePublicContribsCalendar({
      schema: "v2",
      total_contributions: 5,
      private_contributions_included: true,
      weeks: [
        {
          index: 0,
          first_day: "2026-11-29",
          contribution_days: [
            { weekday: 0, count: 2, level: 1 },
            { weekday: 1, count: 3, level: 2 },
          ],
        },
      ],
    });

    expect(parsed).toEqual({
      totalContributions: 5,
      includesPrivateContributions: true,
      weeks: [
        {
          contributionDays: [
            {
              date: "2026-11-29",
              contributionCount: 2,
              contributionLevel: "FIRST_QUARTILE",
            },
            {
              date: "2026-11-30",
              contributionCount: 3,
              contributionLevel: "SECOND_QUARTILE",
            },
          ],
        },
      ],
    });

    expect(parsePublicContribsCalendar({ invalid: true })).toBeNull();
  });
});
