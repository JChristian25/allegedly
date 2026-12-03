"use client";

import { useId, useState } from "react";
import { motion } from "motion/react";
import {
  Activity,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  Flame,
  GitPullRequest,
  Star,
} from "lucide-react";
import { formatTenths } from "@/lib/scoring";
import type { RoundKey, RoundResult, ScoredFighter } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

interface RoundRowProps {
  round: RoundResult;
  left: ScoredFighter;
  right: ScoredFighter;
  instant: boolean;
}

const UNSLOP_EASE = [0.22, 1, 0.36, 1] as const;

const ROUND_PERIOD_LABEL: Record<RoundKey, string> = {
  contributions: "1-year profile calendar",
  consistency: "365-day streaks & rhythm",
  collaboration: "PRs, reviews & issues",
  reach: "Repos, stars & followers",
  tenure: "Account age (tenure)",
};

const ROUND_CODE: Record<RoundKey, string> = {
  contributions: "R1",
  consistency: "R2",
  collaboration: "R3",
  reach: "R4",
  tenure: "R5",
};

function RoundIcon({ roundKey }: { roundKey: RoundKey }) {
  const iconClass = "size-4 text-muted-foreground";
  switch (roundKey) {
    case "contributions":
      return <Activity className={iconClass} strokeWidth={1.5} aria-hidden="true" />;
    case "consistency":
      return <Flame className={iconClass} strokeWidth={1.5} aria-hidden="true" />;
    case "collaboration":
      return <GitPullRequest className={iconClass} strokeWidth={1.5} aria-hidden="true" />;
    case "reach":
      return <Star className={iconClass} strokeWidth={1.5} aria-hidden="true" />;
    case "tenure":
      return <Clock className={iconClass} strokeWidth={1.5} aria-hidden="true" />;
  }
}

export function RoundRow({ round, left, right, instant }: RoundRowProps) {
  const [reposExpanded, setReposExpanded] = useState(false);
  const reposPanelId = useId();

  const leftPct = Math.min(
    100,
    Math.max(0, (round.leftPoints / round.maxPoints) * 100),
  );
  const rightPct = Math.min(
    100,
    Math.max(0, (round.rightPoints / round.maxPoints) * 100),
  );

  const outcomeLabel =
    round.winner === "draw"
      ? "Round tied"
      : round.winner === "left"
        ? `@${left.login} wins (+${formatTenths(round.margin)})`
        : `@${right.login} wins (+${formatTenths(round.margin)})`;

  return (
    <motion.div
      initial={instant ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: instant ? 0 : 0.25, ease: UNSLOP_EASE }}
    >
      <Card className="gap-0 overflow-hidden rounded-2xl border border-border bg-card py-0 ring-0">
        <CardHeader className="border-b border-border p-4 sm:px-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md border border-border bg-secondary px-2 py-1 font-mono text-xs font-medium text-foreground">
                {ROUND_CODE[round.key]}
              </span>
              <RoundIcon roundKey={round.key} />
              <CardTitle className="text-base font-medium text-foreground">
                {round.label}
              </CardTitle>
              <Badge
                variant="outline"
                className="font-mono text-xs font-normal text-muted-foreground"
              >
                {ROUND_PERIOD_LABEL[round.key]}
              </Badge>
            </div>

            <div className="flex items-center gap-2">
              <span className="font-mono text-xs text-muted-foreground tabular-nums">
                Max {formatTenths(round.maxPoints)}
              </span>
              <Badge
                variant="outline"
                className={cn(
                  "font-mono text-xs font-medium",
                  round.winner === "left" &&
                    "border-lime-400/45 bg-lime-400/15 text-lime-300",
                  round.winner === "right" &&
                    "border-orange-400/45 bg-orange-400/15 text-orange-300",
                  round.winner === "draw" &&
                    "border-border bg-secondary text-secondary-foreground",
                )}
              >
                {outcomeLabel}
              </Badge>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          <div className="grid divide-y divide-border sm:grid-cols-2 sm:divide-x sm:divide-y-0">
            {/* Left fighter round gauge */}
            <div
              className={cn(
                "space-y-3 p-4 sm:p-5",
                round.winner === "left" &&
                  "bg-[#161a26] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]",
              )}
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="truncate font-mono text-xs font-medium text-lime-300">
                  @{left.login}
                </span>
                <span className="font-mono text-2xl font-medium text-foreground tabular-nums">
                  {formatTenths(round.leftPoints)}
                  <span className="text-xs font-normal text-muted-foreground">
                    {" "}
                    / {formatTenths(round.maxPoints)}
                  </span>
                </span>
              </div>

              <Progress
                value={leftPct}
                aria-label={`${left.login} ${round.label} score`}
                className="h-2 rounded border border-border bg-[#07080d] [&>[data-slot=progress-indicator]]:bg-lime-400"
              />

              <RawMetricBreakdown side="left" roundKey={round.key} fighter={left} />
            </div>

            {/* Right fighter round gauge */}
            <div
              className={cn(
                "space-y-3 p-4 sm:p-5",
                round.winner === "right" &&
                  "bg-[#161a26] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]",
              )}
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="truncate font-mono text-xs font-medium text-orange-300">
                  @{right.login}
                </span>
                <span className="font-mono text-2xl font-medium text-foreground tabular-nums">
                  {formatTenths(round.rightPoints)}
                  <span className="text-xs font-normal text-muted-foreground">
                    {" "}
                    / {formatTenths(round.maxPoints)}
                  </span>
                </span>
              </div>

              <Progress
                value={rightPct}
                aria-label={`${right.login} ${round.label} score`}
                className="h-2 rounded border border-border bg-[#07080d] [&>[data-slot=progress-indicator]]:bg-orange-400"
              />

              <RawMetricBreakdown side="right" roundKey={round.key} fighter={right} />
            </div>
          </div>

          {round.key === "reach" && (
            <div className="border-t border-border px-4 py-3 sm:px-5">
              <button
                type="button"
                aria-expanded={reposExpanded}
                aria-controls={reposPanelId}
                onClick={() => setReposExpanded((prev) => !prev)}
                className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-border bg-secondary px-3 py-2 font-mono text-xs font-medium text-foreground transition-colors duration-150 hover:bg-secondary/75 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                {reposExpanded ? (
                  <ChevronUp
                    className="size-4 text-muted-foreground"
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                ) : (
                  <ChevronDown
                    className="size-4 text-muted-foreground"
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                )}
                {reposExpanded ? "Hide top repositories" : "Show top repositories"}
              </button>

              {reposExpanded && (
                <div
                  id={reposPanelId}
                  className="mt-3 grid gap-4 border-t border-border pt-3 sm:grid-cols-2"
                >
                  <RepoList fighter={left} accent="lime" />
                  <RepoList fighter={right} accent="orange" />
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
}

function RawMetricBreakdown({
  side,
  roundKey,
  fighter,
}: {
  side: "left" | "right";
  roundKey: RoundKey;
  fighter: ScoredFighter;
}) {
  const m = fighter.metrics;
  const t = fighter.telemetry;

  switch (roundKey) {
    case "contributions":
      return (
        <div
          data-side={side}
          className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs text-muted-foreground tabular-nums"
        >
          <span>
            1y contribs{" "}
            <strong className="font-medium text-foreground">
              {m.yearlyContributions.toLocaleString("en-US")}
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            90d public commits{" "}
            <strong className="font-medium text-foreground">
              {m.commits90d.toLocaleString("en-US")}
            </strong>
          </span>
        </div>
      );

    case "consistency":
      return (
        <div
          data-side={side}
          className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs text-muted-foreground tabular-nums"
        >
          <span>
            Longest{" "}
            <strong className="font-medium text-foreground">
              {m.longestStreakDays}d
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Active{" "}
            <strong className="font-medium text-foreground">
              {m.activeDays}d
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Current{" "}
            <strong className="font-medium text-foreground">
              {m.currentStreakDays}d
            </strong>
          </span>
        </div>
      );

    case "collaboration":
      return (
        <div
          data-side={side}
          className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs text-muted-foreground tabular-nums"
        >
          <span>
            Total PRs{" "}
            <strong className="font-medium text-foreground">
              {m.allTimePullRequests.toLocaleString("en-US")}
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            90d reviews{" "}
            <strong className="font-medium text-foreground">
              {m.reviews90d.toLocaleString("en-US")}
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Total issues{" "}
            <strong className="font-medium text-foreground">
              {m.allTimeIssues.toLocaleString("en-US")}
            </strong>
          </span>
        </div>
      );

    case "reach":
      return (
        <div
          data-side={side}
          className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs text-muted-foreground tabular-nums"
        >
          <span>
            Stars{" "}
            <strong className="font-medium text-foreground">
              {m.stars.toLocaleString("en-US")}
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Repos{" "}
            <strong className="font-medium text-foreground">
              {m.publicRepos.toLocaleString("en-US")}
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Followers{" "}
            <strong className="font-medium text-foreground">
              {m.followers.toLocaleString("en-US")}
            </strong>
          </span>
        </div>
      );

    case "tenure":
      return (
        <div
          data-side={side}
          className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs text-muted-foreground tabular-nums"
        >
          <span>
            Age{" "}
            <strong className="font-medium text-foreground">
              {t?.accountAge.label ?? `${Math.floor(m.accountAgeDays / 365)}y`}
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Joined{" "}
            <strong className="font-medium text-foreground">
              {t?.accountAge.joinedYear ?? "—"}
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Days{" "}
            <strong className="font-medium text-foreground">
              {m.accountAgeDays.toLocaleString("en-US")}
            </strong>
          </span>
        </div>
      );
  }
}

function RepoList({
  fighter,
  accent,
}: {
  fighter: ScoredFighter;
  accent: "lime" | "orange";
}) {
  return (
    <div className="min-w-0 space-y-2">
      <p
        className={cn(
          "font-mono text-xs font-medium",
          accent === "lime" ? "text-lime-300" : "text-orange-300",
        )}
      >
        @{fighter.login} top repos
      </p>
      {fighter.repositories.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          No eligible owned public non-fork repositories
        </p>
      ) : (
        <ul className="space-y-2">
          {fighter.repositories.map((repo) => (
            <li
              key={repo.nameWithOwner}
              className="flex items-center justify-between gap-2 rounded-lg bg-[#07080d] px-3 py-2 text-xs"
            >
              <a
                href={repo.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-w-0 items-center gap-2 font-mono text-foreground underline-offset-4 hover:underline"
              >
                <span className="truncate">{repo.nameWithOwner}</span>
                <ExternalLink
                  className="size-4 shrink-0 text-muted-foreground"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
              </a>
              <div className="flex shrink-0 items-center gap-2 font-mono tabular-nums">
                {repo.primaryLanguage && (
                  <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                    <span
                      className="size-2 rounded-full"
                      style={{
                        backgroundColor: repo.primaryLanguage.color ?? "#94a3b8",
                      }}
                      aria-hidden="true"
                    />
                    {repo.primaryLanguage.name}
                  </span>
                )}
                <span className="text-foreground">
                  {repo.stargazerCount.toLocaleString("en-US")} stars
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
