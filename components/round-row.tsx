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

const ROUND_PERIOD_LABEL: Record<RoundKey, string> = {
  contributions: "1-year profile calendar",
  consistency: "365-day streaks & rhythm",
  collaboration: "PRs, reviews & issues",
  reach: "Repos, stars & followers",
  tenure: "Account age (OG tenure)",
};

const ROUND_CODE: Record<RoundKey, string> = {
  contributions: "R1",
  consistency: "R2",
  collaboration: "R3",
  reach: "R4",
  tenure: "R5",
};

function RoundIcon({ roundKey }: { roundKey: RoundKey }) {
  switch (roundKey) {
    case "contributions":
      return <Activity className="size-4 text-lime-400" aria-hidden="true" />;
    case "consistency":
      return <Flame className="size-4 text-amber-300" aria-hidden="true" />;
    case "collaboration":
      return (
        <GitPullRequest className="size-4 text-violet-400" aria-hidden="true" />
      );
    case "reach":
      return <Star className="size-4 text-amber-300" aria-hidden="true" />;
    case "tenure":
      return <Clock className="size-4 text-emerald-300" aria-hidden="true" />;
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
      initial={instant ? false : { opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: instant ? 0 : 0.25, ease: "easeOut" }}
    >
      <Card
        className={cn(
          "overflow-hidden border border-border/90 bg-card/95 transition-colors",
          round.winner === "left" && "border-lime-400/35",
          round.winner === "right" && "border-violet-400/35",
        )}
      >
        <CardHeader className="border-b border-border/65 bg-background/35 pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-arcade rounded border border-border bg-secondary px-1.5 py-1 text-[9px] text-foreground">
                {ROUND_CODE[round.key]}
              </span>
              <RoundIcon roundKey={round.key} />
              <CardTitle className="text-base font-bold tracking-wide">
                {round.label}
              </CardTitle>
              <Badge
                variant="outline"
                className="font-mono text-[11px] text-muted-foreground"
              >
                {ROUND_PERIOD_LABEL[round.key]}
              </Badge>
            </div>

            <div className="flex items-center gap-2">
              <span className="font-mono text-xs text-muted-foreground">
                Max {formatTenths(round.maxPoints)}
              </span>
              <Badge
                variant="outline"
                className={cn(
                  "font-mono text-xs font-semibold",
                  round.winner === "left" &&
                    "border-lime-400/60 bg-lime-400/15 text-lime-300 shadow-[0_0_16px_-4px_rgba(163,230,53,0.55)]",
                  round.winner === "right" &&
                    "border-violet-400/60 bg-violet-400/15 text-violet-300 shadow-[0_0_16px_-4px_rgba(167,139,250,0.55)]",
                  round.winner === "draw" &&
                    "border-border bg-secondary text-secondary-foreground",
                )}
              >
                {outcomeLabel}
              </Badge>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-3 pt-4">
          <div className="grid gap-3.5 sm:grid-cols-2">
            {/* Left fighter round gauge */}
            <div
              className={cn(
                "space-y-2.5 rounded-xl border border-lime-400/25 bg-lime-400/[0.04] p-3.5",
                round.winner === "left" &&
                  "arcade-shimmer border-lime-400/50 bg-lime-400/[0.08]",
              )}
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="truncate font-mono text-xs font-semibold text-lime-300">
                  @{left.login}
                </span>
                <span className="font-mono text-2xl font-bold text-foreground tabular-nums">
                  {formatTenths(round.leftPoints)}
                  <span className="text-xs font-normal text-muted-foreground">
                    {" "}
                    / {formatTenths(round.maxPoints)}
                  </span>
                </span>
              </div>

              <div className="relative">
                <Progress
                  value={leftPct}
                  aria-label={`${left.login} ${round.label} score`}
                  className="h-3.5 rounded-md border border-lime-400/20 bg-zinc-900 [&>[data-slot=progress-indicator]]:bg-gradient-to-r [&>[data-slot=progress-indicator]]:from-lime-500 [&>[data-slot=progress-indicator]]:to-lime-300 [&>[data-slot=progress-indicator]]:shadow-[0_0_12px_rgba(163,230,53,0.65)]"
                />
                <div
                  className="meter-ticks pointer-events-none absolute inset-0 rounded-md"
                  aria-hidden="true"
                />
              </div>

              <RawMetricBreakdown side="left" roundKey={round.key} fighter={left} />
            </div>

            {/* Right fighter round gauge */}
            <div
              className={cn(
                "space-y-2.5 rounded-xl border border-violet-400/25 bg-violet-400/[0.04] p-3.5",
                round.winner === "right" &&
                  "arcade-shimmer border-violet-400/50 bg-violet-400/[0.08]",
              )}
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="truncate font-mono text-xs font-semibold text-violet-300">
                  @{right.login}
                </span>
                <span className="font-mono text-2xl font-bold text-foreground tabular-nums">
                  {formatTenths(round.rightPoints)}
                  <span className="text-xs font-normal text-muted-foreground">
                    {" "}
                    / {formatTenths(round.maxPoints)}
                  </span>
                </span>
              </div>

              <div className="relative">
                <Progress
                  value={rightPct}
                  aria-label={`${right.login} ${round.label} score`}
                  className="h-3.5 rounded-md border border-violet-400/20 bg-zinc-900 [&>[data-slot=progress-indicator]]:bg-gradient-to-r [&>[data-slot=progress-indicator]]:from-violet-500 [&>[data-slot=progress-indicator]]:to-violet-300 [&>[data-slot=progress-indicator]]:shadow-[0_0_12px_rgba(167,139,250,0.65)]"
                />
                <div
                  className="meter-ticks pointer-events-none absolute inset-0 rounded-md"
                  aria-hidden="true"
                />
              </div>

              <RawMetricBreakdown side="right" roundKey={round.key} fighter={right} />
            </div>
          </div>

          {round.key === "reach" && (
            <div className="pt-1">
              <button
                type="button"
                aria-expanded={reposExpanded}
                aria-controls={reposPanelId}
                onClick={() => setReposExpanded((prev) => !prev)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-amber-300/35 bg-amber-300/10 px-3 py-1.5 font-mono text-xs font-medium text-amber-200 transition-colors hover:border-amber-300/60 hover:bg-amber-300/15 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                {reposExpanded ? (
                  <ChevronUp className="size-3.5" aria-hidden="true" />
                ) : (
                  <ChevronDown className="size-3.5" aria-hidden="true" />
                )}
                {reposExpanded
                  ? "Hide top repositories"
                  : "Show top repositories"}
              </button>

              {reposExpanded && (
                <div
                  id={reposPanelId}
                  className="mt-3 grid gap-3 rounded-xl border border-border/80 bg-background/70 p-3.5 sm:grid-cols-2"
                >
                  <RepoList fighter={left} accent="lime" />
                  <RepoList fighter={right} accent="violet" />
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
          className="flex flex-wrap items-center gap-2 font-mono text-xs text-muted-foreground tabular-nums"
        >
          <span className="rounded border border-border/70 bg-background/60 px-2 py-0.5">
            1y contributions:{" "}
            <span className="font-semibold text-foreground">
              {m.yearlyContributions.toLocaleString("en-US")}
            </span>
          </span>
          <span className="rounded border border-border/70 bg-background/60 px-2 py-0.5">
            90d public commits:{" "}
            <span className="font-semibold text-foreground">
              {m.commits90d.toLocaleString("en-US")}
            </span>
          </span>
        </div>
      );

    case "consistency":
      return (
        <div
          data-side={side}
          className="flex flex-wrap items-center gap-2 font-mono text-xs text-muted-foreground tabular-nums"
        >
          <span className="rounded border border-border/70 bg-background/60 px-2 py-0.5">
            Longest streak:{" "}
            <span className="font-semibold text-foreground">
              {m.longestStreakDays}d
            </span>
          </span>
          <span className="rounded border border-border/70 bg-background/60 px-2 py-0.5">
            Active days:{" "}
            <span className="font-semibold text-foreground">{m.activeDays}d</span>
          </span>
          <span className="rounded border border-border/70 bg-background/60 px-2 py-0.5">
            Current:{" "}
            <span className="font-semibold text-foreground">
              {m.currentStreakDays}d
            </span>
          </span>
        </div>
      );

    case "collaboration":
      return (
        <div
          data-side={side}
          className="flex flex-wrap items-center gap-2 font-mono text-xs text-muted-foreground tabular-nums"
        >
          <span className="rounded border border-border/70 bg-background/60 px-2 py-0.5">
            Total PRs:{" "}
            <span className="font-semibold text-foreground">
              {m.allTimePullRequests.toLocaleString("en-US")}
            </span>
          </span>
          <span className="rounded border border-border/70 bg-background/60 px-2 py-0.5">
            90d reviews:{" "}
            <span className="font-semibold text-foreground">
              {m.reviews90d.toLocaleString("en-US")}
            </span>
          </span>
          <span className="rounded border border-border/70 bg-background/60 px-2 py-0.5">
            Total issues:{" "}
            <span className="font-semibold text-foreground">
              {m.allTimeIssues.toLocaleString("en-US")}
            </span>
          </span>
        </div>
      );

    case "reach":
      return (
        <div
          data-side={side}
          className="flex flex-wrap items-center gap-2 font-mono text-xs text-muted-foreground tabular-nums"
        >
          <span className="rounded border border-border/70 bg-background/60 px-2 py-0.5">
            Stars:{" "}
            <span className="font-semibold text-foreground">
              {m.stars.toLocaleString("en-US")}
            </span>
          </span>
          <span className="rounded border border-border/70 bg-background/60 px-2 py-0.5">
            Repos:{" "}
            <span className="font-semibold text-foreground">
              {m.publicRepos.toLocaleString("en-US")}
            </span>
          </span>
          <span className="rounded border border-border/70 bg-background/60 px-2 py-0.5">
            Followers:{" "}
            <span className="font-semibold text-foreground">
              {m.followers.toLocaleString("en-US")}
            </span>
          </span>
        </div>
      );

    case "tenure":
      return (
        <div
          data-side={side}
          className="flex flex-wrap items-center gap-2 font-mono text-xs text-muted-foreground tabular-nums"
        >
          <span className="rounded border border-border/70 bg-background/60 px-2 py-0.5">
            Age:{" "}
            <span className="font-semibold text-foreground">
              {t?.accountAge.label ?? `${Math.floor(m.accountAgeDays / 365)}y`}
            </span>
          </span>
          <span className="rounded border border-border/70 bg-background/60 px-2 py-0.5">
            Joined:{" "}
            <span className="font-semibold text-foreground">
              {t?.accountAge.joinedYear ?? "—"}
            </span>
          </span>
          <span className="rounded border border-border/70 bg-background/60 px-2 py-0.5">
            Days:{" "}
            <span className="font-semibold text-foreground">
              {m.accountAgeDays.toLocaleString("en-US")}
            </span>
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
  accent: "lime" | "violet";
}) {
  return (
    <div className="min-w-0 space-y-2">
      <p
        className={cn(
          "font-mono text-xs font-semibold",
          accent === "lime" ? "text-lime-300" : "text-violet-300",
        )}
      >
        @{fighter.login} top repos
      </p>
      {fighter.repositories.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          No eligible owned public non-fork repositories.
        </p>
      ) : (
        <ul className="space-y-1.5">
          {fighter.repositories.map((repo) => (
            <li
              key={repo.nameWithOwner}
              className="flex items-center justify-between gap-2 rounded-md border border-border/50 bg-card/60 px-2.5 py-1.5 text-xs transition-colors hover:border-border"
            >
              <a
                href={repo.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-w-0 items-center gap-1 font-mono text-foreground/90 underline-offset-4 hover:underline"
              >
                <span className="truncate">{repo.nameWithOwner}</span>
                <ExternalLink
                  className="size-3 shrink-0 text-muted-foreground"
                  aria-hidden="true"
                />
              </a>
              <div className="flex shrink-0 items-center gap-2 font-mono tabular-nums">
                {repo.primaryLanguage && (
                  <span className="inline-flex items-center gap-1 text-[10px] text-muted-foreground">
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
                <span className="text-amber-300">
                  {repo.stargazerCount.toLocaleString("en-US")} ★
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
