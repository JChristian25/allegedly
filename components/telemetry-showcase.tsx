"use client";

import { useState } from "react";
import { motion } from "motion/react";
import type {
  ContributionDay,
  ContributionLevel,
  ContributionWeek,
  FighterTelemetry,
  ScoredFighter,
} from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface TelemetryShowcaseProps {
  left: ScoredFighter;
  right: ScoredFighter;
  instant: boolean;
}

const UNSLOP_EASE = [0.22, 1, 0.36, 1] as const;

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

  return (
    <motion.section
      aria-label="1-year contribution heatmaps"
      initial={instant ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: instant ? 0 : 0.3, ease: UNSLOP_EASE }}
      className="space-y-4 pt-2"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-6">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-sm font-medium text-foreground">
            Contribution heatmaps
          </h2>
          <Badge variant="outline" className="font-mono text-xs font-normal text-muted-foreground">
            365-day activity
          </Badge>
        </div>
        {(lt.includesPrivateContributions || rt.includesPrivateContributions) && (
          <p className="font-mono text-xs text-lime-300">
            Includes anonymized private contributions visible on GitHub profile
          </p>
        )}
      </div>

      {/* 1-Year Contribution Heatmaps */}
      <div className="space-y-4">
        <ContributionHeatmapCard side="left" fighter={left} telemetry={lt} />
        <ContributionHeatmapCard side="right" fighter={right} telemetry={rt} />
      </div>
    </motion.section>
  );
}

const LIME_LEVEL_CLASSES: Record<ContributionLevel, string> = {
  NONE: "bg-[#07080d] border border-border",
  FIRST_QUARTILE: "bg-lime-950 border border-lime-800/70",
  SECOND_QUARTILE: "bg-lime-700/90 border border-lime-600/60",
  THIRD_QUARTILE: "bg-lime-500 border border-lime-400/70",
  FOURTH_QUARTILE: "bg-lime-300 border border-lime-200",
};

const ORANGE_LEVEL_CLASSES: Record<ContributionLevel, string> = {
  NONE: "bg-[#07080d] border border-border",
  FIRST_QUARTILE: "bg-orange-950 border border-orange-900/70",
  SECOND_QUARTILE: "bg-orange-800/90 border border-orange-700/60",
  THIRD_QUARTILE: "bg-orange-600 border border-orange-500/70",
  FOURTH_QUARTILE: "bg-orange-400 border border-orange-300",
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
}: {
  side: "left" | "right";
  fighter: ScoredFighter;
  telemetry: FighterTelemetry;
}) {
  const [inspectedDay, setInspectedDay] = useState<ContributionDay | null>(null);
  const isLime = side === "left";
  const levelClasses = isLime ? LIME_LEVEL_CLASSES : ORANGE_LEVEL_CLASSES;
  const monthLabels = computeMonthLabels(telemetry.weeks);

  const peakSummary =
    telemetry.peakDay.count > 0
      ? `${telemetry.peakDay.count} (${formatShortUtcDate(telemetry.peakDay.date)})`
      : "0";

  return (
    <Card className="gap-0 overflow-hidden rounded-2xl border border-border bg-card py-0 ring-0">
      <CardHeader className="border-b border-border p-4 sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={cn(
                "font-mono text-xs font-medium",
                isLime ? "text-lime-300" : "text-orange-300",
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
                className="font-mono text-xs font-normal text-muted-foreground"
              >
                + private
              </Badge>
            )}
          </div>

          <span className="rounded-md bg-[#07080d] px-3 py-1 font-mono text-xs text-muted-foreground tabular-nums">
            {inspectedDay
              ? `${inspectedDay.date} · ${inspectedDay.contributionCount} contribution${inspectedDay.contributionCount === 1 ? "" : "s"}`
              : "Hover or focus a day square"}
          </span>
        </div>
      </CardHeader>

      <CardContent className="space-y-4 p-4 sm:p-5">
        <div className="overflow-x-auto pb-1">
          <div className="inline-flex min-w-max flex-col gap-2">
            {/* Month labels row (aligned to strict 4px grid: w-8 + gap-2 = 40px = pl-10) */}
            <div className="flex items-center gap-2 pl-10">
              <div
                className="grid gap-1"
                style={{
                  gridTemplateColumns: `repeat(${telemetry.weeks.length}, 12px)`,
                }}
              >
                {telemetry.weeks.map((_, weekIdx) => (
                  <span
                    key={weekIdx}
                    className="h-4 overflow-visible font-mono text-xs leading-none whitespace-nowrap text-muted-foreground"
                  >
                    {monthLabels.get(weekIdx) ?? ""}
                  </span>
                ))}
              </div>
            </div>

            {/* Weekday rail + 7x53 contribution grid (7*12 + 6*4 = 108px) */}
            <div className="flex items-start gap-2">
              <div
                className="grid h-[108px] w-8 grid-rows-7 gap-1 font-mono text-xs leading-none text-muted-foreground"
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
                className="grid grid-flow-col grid-rows-7 gap-1"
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
                          "size-3 rounded-[2px] transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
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

        {/* Intensity legend + distilled peak/average stats */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-xs text-muted-foreground">
          <span className="font-mono tabular-nums">
            {telemetry.activeDays} active days · peak {peakSummary} ·{" "}
            {telemetry.dailyAverage.toFixed(1)}/day avg · {telemetry.accountAge.label} on GitHub
          </span>
          <div className="flex items-center gap-2 font-mono">
            <span>Less</span>
            <div className="flex items-center gap-1" aria-hidden="true">
              {LEVEL_ORDER.map((level) => (
                <span
                  key={level}
                  className={cn(
                    "inline-block size-3 rounded-[2px]",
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
