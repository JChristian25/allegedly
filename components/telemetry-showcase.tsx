"use client";

import { useState, type ReactNode } from "react";
import { motion } from "motion/react";
import {
  Activity,
  CalendarCheck,
  Clock,
  Flame,
  TrendingUp,
  Users,
} from "lucide-react";
import type {
  ContributionDay,
  ContributionLevel,
  ContributionWeek,
  FighterTelemetry,
  ScoredFighter,
} from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface TelemetryShowcaseProps {
  left: ScoredFighter;
  right: ScoredFighter;
  instant: boolean;
}

const MONTH_ABBR = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function formatShortUtcDate(isoDate: string | null): string {
  if (!isoDate) return "—";
  const parsed = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return `${MONTH_ABBR[parsed.getUTCMonth()]} ${parsed.getUTCDate()}`;
}

function leaderTag(
  leftVal: number,
  rightVal: number,
  leftLogin: string,
  rightLogin: string,
): { label: string; winner: "left" | "right" | "draw" } {
  if (leftVal > rightVal) return { label: `@${leftLogin} leads`, winner: "left" };
  if (rightVal > leftVal) return { label: `@${rightLogin} leads`, winner: "right" };
  return { label: "Tied", winner: "draw" };
}

export function TelemetryShowcase({
  left,
  right,
  instant,
}: TelemetryShowcaseProps) {
  if (!left.telemetry || !right.telemetry) {
    return null;
  }

  const lt = left.telemetry;
  const rt = right.telemetry;

  const contribLeader = leaderTag(
    lt.yearlyContributions,
    rt.yearlyContributions,
    left.login,
    right.login,
  );
  const longestLeader = leaderTag(
    lt.longestStreak.days,
    rt.longestStreak.days,
    left.login,
    right.login,
  );
  const ageLeader = leaderTag(
    lt.accountAge.totalDays,
    rt.accountAge.totalDays,
    left.login,
    right.login,
  );
  const activeLeader = leaderTag(
    lt.activeDays,
    rt.activeDays,
    left.login,
    right.login,
  );
  const peakLeader = leaderTag(
    lt.peakDay.count,
    rt.peakDay.count,
    left.login,
    right.login,
  );
  const prLeader = leaderTag(
    lt.allTimePullRequests,
    rt.allTimePullRequests,
    left.login,
    right.login,
  );

  const leftActivePct =
    lt.totalDays > 0 ? Math.round((lt.activeDays / lt.totalDays) * 100) : 0;
  const rightActivePct =
    rt.totalDays > 0 ? Math.round((rt.activeDays / rt.totalDays) * 100) : 0;

  return (
    <motion.section
      aria-label="1-year profile telemetry and contribution heatmaps"
      initial={instant ? false : { opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: instant ? 0 : 0.28, ease: "easeOut" }}
      className="space-y-4 pt-1"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-5">
        <div className="flex items-center gap-2">
          <span className="font-arcade text-[11px] tracking-wider text-foreground uppercase">
            Profile Receipts
          </span>
          <Badge variant="outline" className="font-mono text-[11px] text-muted-foreground">
            365-day calendar &amp; all-time stats
          </Badge>
        </div>
        {(lt.includesPrivateContributions || rt.includesPrivateContributions) && (
          <p className="font-mono text-[11px] text-lime-300/90">
            Includes anonymized private contributions visible on GitHub profile
          </p>
        )}
      </div>

      {/* Head-to-head telemetry grid */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <StatComparisonCard
          title="Overall Contributions"
          subtitle="1-year profile calendar"
          icon={<Activity className="size-4 text-lime-400" aria-hidden="true" />}
          leader={contribLeader}
          leftLogin={left.login}
          leftValue={lt.yearlyContributions.toLocaleString("en-US")}
          leftDetail={`${lt.dailyAverage.toFixed(1)} / day avg`}
          rightLogin={right.login}
          rightValue={rt.yearlyContributions.toLocaleString("en-US")}
          rightDetail={`${rt.dailyAverage.toFixed(1)} / day avg`}
        />

        <StatComparisonCard
          title="Longest Streak"
          subtitle="Consecutive active days"
          icon={<Flame className="size-4 text-amber-300" aria-hidden="true" />}
          leader={longestLeader}
          leftLogin={left.login}
          leftValue={`${lt.longestStreak.days}d`}
          leftDetail={
            lt.longestStreak.days > 0
              ? `${formatShortUtcDate(lt.longestStreak.startDate)} – ${formatShortUtcDate(lt.longestStreak.endDate)}`
              : "No active streak"
          }
          rightLogin={right.login}
          rightValue={`${rt.longestStreak.days}d`}
          rightDetail={
            rt.longestStreak.days > 0
              ? `${formatShortUtcDate(rt.longestStreak.startDate)} – ${formatShortUtcDate(rt.longestStreak.endDate)}`
              : "No active streak"
          }
        />

        <StatComparisonCard
          title="Account Age (OG)"
          subtitle="Time since GitHub join"
          icon={<Clock className="size-4 text-emerald-300" aria-hidden="true" />}
          leader={ageLeader}
          leftLogin={left.login}
          leftValue={lt.accountAge.label}
          leftDetail={`Joined ${lt.accountAge.joinedYear} (${lt.accountAge.totalDays.toLocaleString("en-US")}d)`}
          rightLogin={right.login}
          rightValue={rt.accountAge.label}
          rightDetail={`Joined ${rt.accountAge.joinedYear} (${rt.accountAge.totalDays.toLocaleString("en-US")}d)`}
        />

        <StatComparisonCard
          title="Active Days"
          subtitle={`Current streak: ${lt.currentStreak.days}d vs ${rt.currentStreak.days}d`}
          icon={<CalendarCheck className="size-4 text-violet-300" aria-hidden="true" />}
          leader={activeLeader}
          leftLogin={left.login}
          leftValue={`${lt.activeDays}d`}
          leftDetail={`${leftActivePct}% consistency`}
          rightLogin={right.login}
          rightValue={`${rt.activeDays}d`}
          rightDetail={`${rightActivePct}% consistency`}
        />

        <StatComparisonCard
          title="Peak Day"
          subtitle="Highest single-day output"
          icon={<TrendingUp className="size-4 text-amber-300" aria-hidden="true" />}
          leader={peakLeader}
          leftLogin={left.login}
          leftValue={lt.peakDay.count.toLocaleString("en-US")}
          leftDetail={
            lt.peakDay.date ? formatShortUtcDate(lt.peakDay.date) : "No contributions"
          }
          rightLogin={right.login}
          rightValue={rt.peakDay.count.toLocaleString("en-US")}
          rightDetail={
            rt.peakDay.date ? formatShortUtcDate(rt.peakDay.date) : "No contributions"
          }
        />

        <ProfileFootprintCard
          leftLogin={left.login}
          rightLogin={right.login}
          leftTelemetry={lt}
          rightTelemetry={rt}
          leader={prLeader}
        />
      </div>

      {/* 1-Year Contribution Heatmaps */}
      <div className="space-y-3">
        <ContributionHeatmapCard
          side="left"
          fighter={left}
          telemetry={lt}
          instant={instant}
        />
        <ContributionHeatmapCard
          side="right"
          fighter={right}
          telemetry={rt}
          instant={instant}
        />
      </div>
    </motion.section>
  );
}

function LeaderBadge({
  leader,
}: {
  leader: { label: string; winner: "left" | "right" | "draw" };
}) {
  return (
    <Badge
      variant="outline"
      className={cn(
        "font-mono text-[10px]",
        leader.winner === "left" &&
          "border-lime-400/45 bg-lime-400/15 text-lime-300",
        leader.winner === "right" &&
          "border-violet-400/45 bg-violet-400/15 text-violet-300",
        leader.winner === "draw" &&
          "border-border bg-secondary text-muted-foreground",
      )}
    >
      {leader.label}
    </Badge>
  );
}

function StatComparisonCard({
  title,
  subtitle,
  icon,
  leader,
  leftLogin,
  leftValue,
  leftDetail,
  rightLogin,
  rightValue,
  rightDetail,
}: {
  title: string;
  subtitle: string;
  icon: ReactNode;
  leader: { label: string; winner: "left" | "right" | "draw" };
  leftLogin: string;
  leftValue: string;
  leftDetail: string;
  rightLogin: string;
  rightValue: string;
  rightDetail: string;
}) {
  return (
    <Card className="border border-border/85 bg-card/95">
      <CardHeader className="border-b border-border/60 pb-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-0.5">
            <CardTitle className="flex items-center gap-1.5 text-sm font-semibold">
              {icon}
              {title}
            </CardTitle>
            <p className="text-[11px] text-muted-foreground">{subtitle}</p>
          </div>
          <LeaderBadge leader={leader} />
        </div>
      </CardHeader>

      <CardContent className="grid grid-cols-2 gap-2.5 pt-3">
        <div className="min-w-0 rounded-lg border border-lime-400/20 bg-lime-400/[0.04] p-2.5">
          <p className="truncate font-mono text-[10px] text-lime-300">
            @{leftLogin}
          </p>
          <p className="mt-0.5 font-mono text-xl font-bold text-foreground tabular-nums">
            {leftValue}
          </p>
          <p className="truncate font-mono text-[10px] text-muted-foreground">
            {leftDetail}
          </p>
        </div>

        <div className="min-w-0 rounded-lg border border-violet-400/20 bg-violet-400/[0.04] p-2.5">
          <p className="truncate font-mono text-[10px] text-violet-300">
            @{rightLogin}
          </p>
          <p className="mt-0.5 font-mono text-xl font-bold text-foreground tabular-nums">
            {rightValue}
          </p>
          <p className="truncate font-mono text-[10px] text-muted-foreground">
            {rightDetail}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

function ProfileFootprintCard({
  leftLogin,
  rightLogin,
  leftTelemetry,
  rightTelemetry,
  leader,
}: {
  leftLogin: string;
  rightLogin: string;
  leftTelemetry: FighterTelemetry;
  rightTelemetry: FighterTelemetry;
  leader: { label: string; winner: "left" | "right" | "draw" };
}) {
  const rows = [
    {
      label: "All-time PRs",
      left: leftTelemetry.allTimePullRequests.toLocaleString("en-US"),
      right: rightTelemetry.allTimePullRequests.toLocaleString("en-US"),
    },
    {
      label: "All-time issues",
      left: leftTelemetry.allTimeIssues.toLocaleString("en-US"),
      right: rightTelemetry.allTimeIssues.toLocaleString("en-US"),
    },
    {
      label: "Stars earned",
      left: leftTelemetry.totalStarsEarned.toLocaleString("en-US"),
      right: rightTelemetry.totalStarsEarned.toLocaleString("en-US"),
    },
    {
      label: "Public repos",
      left: leftTelemetry.publicRepos.toLocaleString("en-US"),
      right: rightTelemetry.publicRepos.toLocaleString("en-US"),
    },
    {
      label: "Followers",
      left: leftTelemetry.followers.toLocaleString("en-US"),
      right: rightTelemetry.followers.toLocaleString("en-US"),
    },
  ];

  return (
    <Card className="border border-border/85 bg-card/95">
      <CardHeader className="border-b border-border/60 pb-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-0.5">
            <CardTitle className="flex items-center gap-1.5 text-sm font-semibold">
              <Users className="size-4 text-violet-300" aria-hidden="true" />
              GitHub Stats
            </CardTitle>
            <p className="text-[11px] text-muted-foreground">
              All-time PRs, issues, stars &amp; repos
            </p>
          </div>
          <LeaderBadge leader={leader} />
        </div>
      </CardHeader>

      <CardContent className="space-y-1.5 pt-3">
        <div className="grid grid-cols-[1fr_auto_auto] gap-x-3 font-mono text-[10px] text-muted-foreground">
          <span>Metric</span>
          <span className="truncate text-right text-lime-300">@{leftLogin}</span>
          <span className="truncate text-right text-violet-300">@{rightLogin}</span>
        </div>
        <div className="space-y-1">
          {rows.map((row) => (
            <div
              key={row.label}
              className="grid grid-cols-[1fr_auto_auto] items-center gap-x-3 rounded border border-border/50 bg-background/45 px-2 py-1 font-mono text-xs tabular-nums"
            >
              <span className="text-muted-foreground">{row.label}</span>
              <span className="min-w-12 text-right font-semibold text-foreground">
                {row.left}
              </span>
              <span className="min-w-12 text-right font-semibold text-foreground">
                {row.right}
              </span>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

const LIME_LEVEL_CLASSES: Record<ContributionLevel, string> = {
  NONE: "bg-zinc-900/95 border border-zinc-800/80",
  FIRST_QUARTILE: "bg-lime-950 border border-lime-800/70",
  SECOND_QUARTILE: "bg-lime-700/90 border border-lime-600/60",
  THIRD_QUARTILE: "bg-lime-500 border border-lime-400/70",
  FOURTH_QUARTILE:
    "bg-lime-300 border border-lime-200 shadow-[0_0_8px_rgba(190,242,100,0.65)]",
};

const VIOLET_LEVEL_CLASSES: Record<ContributionLevel, string> = {
  NONE: "bg-zinc-900/95 border border-zinc-800/80",
  FIRST_QUARTILE: "bg-violet-950 border border-violet-800/70",
  SECOND_QUARTILE: "bg-violet-700/90 border border-violet-600/60",
  THIRD_QUARTILE: "bg-violet-500 border border-violet-400/70",
  FOURTH_QUARTILE:
    "bg-violet-300 border border-violet-200 shadow-[0_0_8px_rgba(196,181,253,0.65)]",
};

const LEVEL_ORDER: ContributionLevel[] = [
  "NONE",
  "FIRST_QUARTILE",
  "SECOND_QUARTILE",
  "THIRD_QUARTILE",
  "FOURTH_QUARTILE",
];

function computeMonthLabels(weeks: ContributionWeek[]): Map<number, string> {
  const labels = new Map<number, string>();
  let lastMonth = -1;
  let lastLabeledCol = -99;

  weeks.forEach((week, colIndex) => {
    const firstDay = week.contributionDays[0];
    if (!firstDay) return;
    const month = Number(firstDay.date.slice(5, 7)) - 1;
    if (Number.isNaN(month) || month < 0 || month > 11) return;
    if (month !== lastMonth) {
      lastMonth = month;
      if (colIndex - lastLabeledCol >= 3) {
        labels.set(colIndex, MONTH_ABBR[month]);
        lastLabeledCol = colIndex;
      }
    }
  });

  return labels;
}

function ContributionHeatmapCard({
  side,
  fighter,
  telemetry,
  instant,
}: {
  side: "left" | "right";
  fighter: ScoredFighter;
  telemetry: FighterTelemetry;
  instant: boolean;
}) {
  const [inspectedDay, setInspectedDay] = useState<ContributionDay | null>(null);
  const isLime = side === "left";
  const levelClasses = isLime ? LIME_LEVEL_CLASSES : VIOLET_LEVEL_CLASSES;
  const monthLabels = computeMonthLabels(telemetry.weeks);

  return (
    <Card
      className={cn(
        "overflow-hidden border bg-card/95",
        isLime ? "border-lime-400/30" : "border-violet-400/30",
      )}
    >
      <CardHeader className="border-b border-border/60 pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={cn(
                "font-mono text-xs font-bold",
                isLime ? "text-lime-300" : "text-violet-300",
              )}
            >
              @{fighter.login}
            </span>
            <span className="font-mono text-xs text-foreground tabular-nums">
              {telemetry.yearlyContributions.toLocaleString("en-US")} contributions in the last year
            </span>
            {telemetry.includesPrivateContributions && (
              <Badge
                variant="outline"
                className="font-mono text-[10px] text-muted-foreground"
              >
                + private
              </Badge>
            )}
          </div>

          <span className="rounded border border-border/70 bg-background/60 px-2.5 py-0.5 font-mono text-[11px] text-muted-foreground tabular-nums">
            {inspectedDay
              ? `${inspectedDay.date} · ${inspectedDay.contributionCount} contribution${inspectedDay.contributionCount === 1 ? "" : "s"}`
              : "Hover or focus a day square"}
          </span>
        </div>
      </CardHeader>

      <CardContent className="space-y-3 pt-4">
        <div className="overflow-x-auto pb-1">
          <div className="inline-flex min-w-max flex-col gap-1.5">
            {/* Month labels row */}
            <div className="flex items-center gap-2 pl-7">
              <div
                className="grid gap-[3px]"
                style={{
                  gridTemplateColumns: `repeat(${telemetry.weeks.length}, 11px)`,
                }}
              >
                {telemetry.weeks.map((_, weekIdx) => (
                  <span
                    key={weekIdx}
                    className="h-3 overflow-visible font-mono text-[10px] leading-none whitespace-nowrap text-muted-foreground"
                  >
                    {monthLabels.get(weekIdx) ?? ""}
                  </span>
                ))}
              </div>
            </div>

            {/* Weekday rail + 7x53 contribution grid */}
            <div className="flex items-start gap-2">
              <div
                className="grid h-[95px] w-5 grid-rows-7 gap-[3px] font-mono text-[9px] leading-none text-muted-foreground"
                aria-hidden="true"
              >
                <span />
                <span className="self-center">Mon</span>
                <span />
                <span className="self-center">Wed</span>
                <span />
                <span className="self-center">Fri</span>
                <span />
              </div>

              <div
                className="grid grid-flow-col grid-rows-7 gap-[3px]"
                role="grid"
                aria-label={`${fighter.login} 1-year contribution graph`}
              >
                {telemetry.weeks.map((week, weekIdx) =>
                  week.contributionDays.map((day, dayIdx) => {
                    const label = `${day.date}: ${day.contributionCount} contribution${day.contributionCount === 1 ? "" : "s"}`;
                    return (
                      <button
                        key={`${weekIdx}-${day.date}-${dayIdx}`}
                        type="button"
                        title={label}
                        aria-label={label}
                        onMouseEnter={() => setInspectedDay(day)}
                        onFocus={() => setInspectedDay(day)}
                        onClick={() => setInspectedDay(day)}
                        className={cn(
                          "size-[11px] rounded-[2px] transition-transform focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                          !instant && "hover:z-10 hover:scale-125",
                          levelClasses[day.contributionLevel],
                        )}
                      />
                    );
                  }),
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Contribution intensity legend */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
          <span className="font-mono">
            {telemetry.activeDays} active days · longest streak{" "}
            {telemetry.longestStreak.days}d · account age{" "}
            {telemetry.accountAge.label}
          </span>
          <div className="flex items-center gap-1.5 font-mono">
            <span>Less</span>
            <div className="flex items-center gap-1" aria-hidden="true">
              {LEVEL_ORDER.map((level) => (
                <span
                  key={level}
                  className={cn(
                    "inline-block size-[11px] rounded-[2px]",
                    levelClasses[level],
                  )}
                />
              ))}
            </div>
            <span>More</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
