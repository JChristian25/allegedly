"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  Info,
  Play,
  RotateCcw,
  Trophy,
  Volume2,
  VolumeX,
} from "lucide-react";
import { playVictorySfx } from "@/lib/arcade-sfx";
import { validateBattleSearchParams } from "@/lib/handles";
import { formatTenths } from "@/lib/scoring";
import type {
  BattleErrorResponse,
  BattleSide,
  BattleSuccessResponse,
  RoundKey,
  ScoredFighter,
} from "@/lib/types";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Confetti, type ConfettiRef } from "@/components/ui/confetti";
import { Input } from "@/components/ui/input";
import { NumberTicker } from "@/components/ui/number-ticker";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { BattleError } from "./battle-error";
import { BattleShowdown } from "./battle-showdown";
import { BattleSkeleton } from "./battle-skeleton";
import { LanguagesCard } from "./languages-card";
import { RoundRow } from "./round-row";
import { TelemetryShowcase } from "./telemetry-showcase";

interface BattleArenaProps {
  queryEntries: Array<[string, string]>;
  rawLeft: string;
  rawRight: string;
}

type FetchState =
  | { status: "loading" }
  | { status: "error"; error: BattleErrorResponse }
  | { status: "success"; data: BattleSuccessResponse };

const ROUND_SHORT_CODE: Record<RoundKey, string> = {
  contributions: "R1",
  consistency: "R2",
  collaboration: "R3",
  reach: "R4",
  tenure: "R5",
};

function formatUtcTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return `${date.toISOString().slice(0, 19).replace("T", " ")} UTC`;
}

function initialsForFighter(fighter: ScoredFighter): string {
  const source = (fighter.name || fighter.login).trim();
  return source.slice(0, 2).toUpperCase() || "GH";
}

export function BattleArena({
  queryEntries,
  rawLeft,
  rawRight,
}: BattleArenaProps) {
  const [retryNonce, setRetryNonce] = useState(0);
  const queryKey = useMemo(
    () => queryEntries.map(([k, v]) => `${k}=${v}`).join("&"),
    [queryEntries],
  );

  return (
    <BattleArenaSession
      key={`${queryKey}:${retryNonce}`}
      queryEntries={queryEntries}
      rawLeft={rawLeft}
      rawRight={rawRight}
      onRetry={() => setRetryNonce((n) => n + 1)}
    />
  );
}

function BattleArenaSession({
  queryEntries,
  rawLeft,
  rawRight,
  onRetry,
}: BattleArenaProps & { onRetry: () => void }) {
  const prefersReducedMotion = useReducedMotion() === true;
  const validation = useMemo(
    () => validateBattleSearchParams(new URLSearchParams(queryEntries)),
    [queryEntries],
  );

  const [fetchState, setFetchState] = useState<FetchState>(() =>
    validation.ok
      ? { status: "loading" }
      : { status: "error", error: validation.error },
  );

  const [showdownDone, setShowdownDone] = useState(false);
  const [animatedFinish, setAnimatedFinish] = useState(false);
  const [showdownKey, setShowdownKey] = useState(0);
  const [sfxEnabled, setSfxEnabled] = useState(true);
  const [copied, setCopied] = useState(false);
  const [manualCopyUrl, setManualCopyUrl] = useState<string | null>(null);
  const [scoringOpen, setScoringOpen] = useState(false);

  const scoringPanelId = useId();
  const confettiRef = useRef<ConfettiRef>(null);
  const confettiFiredRef = useRef(false);
  const copiedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copiedTimerRef.current !== null) {
        clearTimeout(copiedTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!validation.ok) {
      return;
    }

    const controller = new AbortController();
    const apiParams = new URLSearchParams({
      left: validation.left,
      right: validation.right,
    });

    fetch(`/api/battle?${apiParams.toString()}`, {
      signal: controller.signal,
    })
      .then(async (response) => {
        let payload: unknown = null;
        try {
          payload = await response.json();
        } catch {
          payload = null;
        }

        if (!response.ok) {
          const apiError =
            payload &&
            typeof payload === "object" &&
            "code" in payload &&
            "message" in payload
              ? (payload as BattleErrorResponse)
              : {
                  code: "GITHUB_UNAVAILABLE" as const,
                  message: "Could not load battle stats. Please try again.",
                };
          setFetchState({ status: "error", error: apiError });
          return;
        }

        if (!payload || typeof payload !== "object" || !("fighters" in payload)) {
          setFetchState({
            status: "error",
            error: {
              code: "GITHUB_UNAVAILABLE",
              message: "Received an invalid response from the battle server.",
            },
          });
          return;
        }

        setFetchState({
          status: "success",
          data: payload as BattleSuccessResponse,
        });
      })
      .catch((error: unknown) => {
        if (error instanceof Error && error.name === "AbortError") {
          return;
        }
        setFetchState({
          status: "error",
          error: {
            code: "GITHUB_UNAVAILABLE",
            message: "Network error while loading GitHub battle stats. Please try again.",
          },
        });
      });

    return () => {
      controller.abort();
    };
  }, [validation]);

  const battleData = fetchState.status === "success" ? fetchState.data : null;
  const isBoardVisible = battleData !== null && (prefersReducedMotion || showdownDone);
  const instant = prefersReducedMotion || !animatedFinish;

  const handleShowdownComplete = useCallback((animated: boolean) => {
    setAnimatedFinish(animated);
    setShowdownDone(true);
  }, []);

  useEffect(() => {
    if (
      !battleData ||
      !isBoardVisible ||
      !animatedFinish ||
      prefersReducedMotion ||
      battleData.winner === "draw" ||
      confettiFiredRef.current
    ) {
      return;
    }

    confettiFiredRef.current = true;
    playVictorySfx(sfxEnabled);

    const colors =
      battleData.winner === "left"
        ? ["#a3e635", "#bef264", "#f3f5f8"]
        : ["#a78bfa", "#c4b5fd", "#f3f5f8"];

    void confettiRef.current?.fire({
      particleCount: 80,
      spread: 80,
      origin: { x: 0.5, y: 0.52 },
      colors,
    });
  }, [battleData, isBoardVisible, animatedFinish, prefersReducedMotion, sfxEnabled]);

  const liveAnnouncement =
    battleData && isBoardVisible
      ? `GitHub battle score complete. @${battleData.fighters.left.login}: ${formatTenths(battleData.fighters.left.points.total)} out of 100. @${battleData.fighters.right.login}: ${formatTenths(battleData.fighters.right.points.total)} out of 100. ${battleData.verdict.summary}`
      : "";

  if (fetchState.status !== "success") {
    return (
      <>
        <div className="sr-only" aria-live="polite" aria-atomic="true">
          {liveAnnouncement}
        </div>
        {fetchState.status === "loading" ? (
          <BattleSkeleton />
        ) : (
          <BattleError
            error={fetchState.error}
            rawLeft={rawLeft}
            rawRight={rawRight}
            onRetry={onRetry}
          />
        )}
      </>
    );
  }

  const data = fetchState.data;
  const { left, right } = data.fighters;

  async function handleCopyMatchup() {
    const shareParams = new URLSearchParams({
      left: left.login,
      right: right.login,
    });
    const canonicalUrl = `${window.location.origin}/battle?${shareParams.toString()}`;

    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error("Clipboard API unavailable");
      }
      await navigator.clipboard.writeText(canonicalUrl);
      setManualCopyUrl(null);
      setCopied(true);
      if (copiedTimerRef.current !== null) {
        clearTimeout(copiedTimerRef.current);
      }
      copiedTimerRef.current = setTimeout(() => {
        setCopied(false);
        copiedTimerRef.current = null;
      }, 2500);
    } catch {
      setCopied(false);
      setManualCopyUrl(canonicalUrl);
    }
  }

  function handleReplayShowdown() {
    confettiFiredRef.current = false;
    setAnimatedFinish(false);
    setShowdownDone(false);
    setShowdownKey((k) => k + 1);
  }

  if (!isBoardVisible) {
    return (
      <>
        <div className="sr-only" aria-live="polite" aria-atomic="true">
          {liveAnnouncement}
        </div>
        <BattleShowdown
          key={showdownKey}
          data={data}
          sfxEnabled={sfxEnabled}
          onToggleSfx={() => setSfxEnabled((prev) => !prev)}
          onComplete={handleShowdownComplete}
        />
      </>
    );
  }

  return (
    <>
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {liveAnnouncement}
      </div>

      <div className="relative mx-auto w-full max-w-4xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        <Confetti
          ref={confettiRef}
          manualstart
          globalOptions={{ resize: true, useWorker: false }}
          className="pointer-events-none fixed inset-0 z-50 size-full"
          aria-hidden="true"
        />

        {/* Top Arcade Header */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 pb-4">
          <div className="space-y-1">
            <Link
              href="/"
              className="font-arcade neon-title-pulse inline-block text-base tracking-wider text-foreground transition-opacity hover:opacity-90 sm:text-lg"
            >
              ALLEGEDLY
            </Link>
            <p className="text-xs text-muted-foreground">
              Drop two handles. Show the receipts.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!prefersReducedMotion && (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setSfxEnabled((prev) => !prev)}
                  aria-label={sfxEnabled ? "Mute arcade sound effects" : "Enable arcade sound effects"}
                  className="cursor-pointer font-mono text-xs"
                >
                  {sfxEnabled ? (
                    <Volume2 className="size-3.5 text-lime-400" aria-hidden="true" />
                  ) : (
                    <VolumeX className="size-3.5 text-muted-foreground" aria-hidden="true" />
                  )}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleReplayShowdown}
                  className="cursor-pointer border-amber-300/40 font-mono text-xs text-amber-200 hover:border-amber-300/70 hover:bg-amber-300/10"
                >
                  <Play className="size-3.5" aria-hidden="true" />
                  Replay showdown
                </Button>
              </>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleCopyMatchup}
              className="cursor-pointer font-mono text-xs hover:border-lime-400/50"
            >
              {copied ? (
                <>
                  <Check className="size-3.5 text-lime-400" aria-hidden="true" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="size-3.5" aria-hidden="true" />
                  Copy matchup
                </>
              )}
            </Button>
            <Button
              asChild
              variant="secondary"
              size="sm"
              className="border border-border/80 font-mono text-xs hover:border-violet-400/50"
            >
              <Link href="/">
                <RotateCcw className="size-3.5" aria-hidden="true" />
                New battle
              </Link>
            </Button>
          </div>
        </header>

        {manualCopyUrl && (
          <div className="space-y-1.5 rounded-lg border border-border bg-card/95 p-3">
            <p className="text-xs text-muted-foreground">
              Clipboard access is unavailable. Copy this canonical matchup URL:
            </p>
            <Input
              readOnly
              value={manualCopyUrl}
              aria-label="Canonical matchup URL"
              onFocus={(event) => event.currentTarget.select()}
              className="h-9 font-mono text-xs"
            />
          </div>
        )}

        {/* Unified Championship Hero Broadcast Card */}
        <motion.section
          aria-label="Fighters, final score, and verdict"
          initial={instant ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: instant ? 0 : 0.28 }}
        >
          <Card className="cyber-corners relative overflow-hidden border border-border bg-card/95 shadow-[0_28px_80px_-24px_rgba(0,0,0,0.9)]">
            <div
              className="h-1 w-full bg-gradient-to-r from-lime-400 via-emerald-400 to-violet-400"
              aria-hidden="true"
            />
            <div
              className="arena-floor-grid pointer-events-none absolute inset-x-0 bottom-0 h-28 opacity-55"
              aria-hidden="true"
            />

            <CardHeader className="relative z-10 border-b border-border/70 bg-background/40 pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="font-arcade text-[10px] tracking-wider text-foreground uppercase sm:text-xs">
                  Championship Matchup // Out of 100
                </CardTitle>

                {/* 5-Round Match Strip */}
                <div
                  className="flex flex-wrap items-center gap-1.5"
                  aria-label="Round winners summary"
                >
                  {data.rounds.map((round) => (
                    <span
                      key={round.key}
                      title={`${round.label}: ${
                        round.winner === "draw"
                          ? "Tie"
                          : round.winner === "left"
                            ? `@${left.login} wins`
                            : `@${right.login} wins`
                      }`}
                      className={cn(
                        "rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold",
                        round.winner === "left" &&
                          "border-lime-400/50 bg-lime-400/15 text-lime-300",
                        round.winner === "right" &&
                          "border-violet-400/50 bg-violet-400/15 text-violet-300",
                        round.winner === "draw" &&
                          "border-border bg-secondary text-muted-foreground",
                      )}
                    >
                      {ROUND_SHORT_CODE[round.key]}
                    </span>
                  ))}
                </div>
              </div>
            </CardHeader>

            <CardContent className="relative z-10 space-y-5 pt-5">
              {/* Side-by-side Fighters + VS Clash */}
              <div className="grid grid-cols-[1fr_auto_1fr] items-stretch gap-2 sm:gap-4">
                <ChampionshipFighterCorner
                  side="left"
                  fighter={left}
                  winner={data.winner}
                  instant={instant}
                />

                <div className="flex items-center justify-center" aria-hidden="true">
                  <div className="vs-badge-pulse font-arcade flex size-8 shrink-0 items-center justify-center rounded-full border-2 border-background text-[9px] font-bold text-zinc-950 sm:size-11 sm:text-[11px]">
                    VS
                  </div>
                </div>

                <ChampionshipFighterCorner
                  side="right"
                  fighter={right}
                  winner={data.winner}
                  instant={instant}
                />
              </div>

              {/* Verdict Marquee */}
              <motion.div
                initial={instant ? false : { opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: instant ? 0 : 0.25 }}
                className={cn(
                  "arcade-shimmer rounded-xl border p-4 sm:p-5",
                  data.winner === "left" &&
                    "arcade-card-lime border-lime-400/65 bg-gradient-to-r from-lime-400/15 via-lime-400/5 to-transparent",
                  data.winner === "right" &&
                    "arcade-card-violet border-violet-400/65 bg-gradient-to-r from-violet-400/15 via-violet-400/5 to-transparent",
                  data.winner === "draw" && "border-border bg-secondary/75",
                )}
              >
                <div className="flex flex-wrap items-center gap-2.5">
                  <Trophy
                    className={cn(
                      "size-5 shrink-0",
                      data.winner === "left" && "text-lime-300",
                      data.winner === "right" && "text-violet-300",
                      data.winner === "draw" && "text-muted-foreground",
                    )}
                    aria-hidden="true"
                  />
                  <span className="font-arcade text-xs leading-relaxed text-foreground sm:text-sm">
                    {data.winner === "draw"
                      ? "DRAW"
                      : data.winner === "left"
                        ? `K.O. // WINNER: @${left.login}`
                        : `K.O. // WINNER: @${right.login}`}
                  </span>
                </div>
                <p className="mt-2 text-sm font-medium text-foreground/95">
                  {data.verdict.summary}
                </p>
              </motion.div>
            </CardContent>
          </Card>
        </motion.section>

        {/* Most Used Languages */}
        <LanguagesCard left={left} right={right} />

        {/* 5 Scored Round Breakdown Cards */}
        <section aria-label="Battle rounds" className="space-y-3">
          <div className="flex items-center justify-between border-t border-border/70 pt-4">
            <span className="font-arcade text-[11px] tracking-wider text-foreground uppercase">
              Round-by-Round Receipts
            </span>
            <span className="font-mono text-[11px] text-muted-foreground">
              5 categories · 100.0 pts max
            </span>
          </div>
          {data.rounds.map((round) => (
            <RoundRow
              key={round.key}
              round={round}
              left={left}
              right={right}
              instant={instant}
            />
          ))}
        </section>

        {/* 1-Year Profile Stats & 53-Week Contribution Heatmaps */}
        <TelemetryShowcase left={left} right={right} instant={instant} />

        {/* Window Metadata & How Scoring Works */}
        <footer className="space-y-3 rounded-xl border border-border/80 bg-card/85 p-4 text-xs text-muted-foreground">
          <div className="grid gap-2 sm:grid-cols-2">
            <div>
              <span className="font-mono text-foreground/85">
                90-day review window:{" "}
              </span>
              <span className="font-mono">
                {formatUtcTimestamp(data.window.from)} →{" "}
                {formatUtcTimestamp(data.window.to)}
              </span>
            </div>
            <div>
              <span className="font-mono text-foreground/85">Fetched at: </span>
              <span className="font-mono">{formatUtcTimestamp(data.fetchedAt)}</span>
            </div>
          </div>

          <div className="border-t border-border/60 pt-3">
            <button
              type="button"
              aria-expanded={scoringOpen}
              aria-controls={scoringPanelId}
              onClick={() => setScoringOpen((prev) => !prev)}
              className="inline-flex cursor-pointer items-center gap-1.5 font-mono text-xs font-medium text-foreground hover:text-lime-300 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <Info className="size-3.5" aria-hidden="true" />
              How scoring works
              {scoringOpen ? (
                <ChevronUp className="size-3.5" aria-hidden="true" />
              ) : (
                <ChevronDown className="size-3.5" aria-hidden="true" />
              )}
            </button>

            {scoringOpen && (
              <div id={scoringPanelId} className="mt-3 space-y-2 text-xs leading-relaxed">
                <ul className="space-y-1 font-mono text-foreground/90">
                  <li>
                    • R1 Contributions (max 30.0): 0.05 × min(1y contributions, 600)
                  </li>
                  <li>
                    • R2 Streaks &amp; Consistency (max 25.0): 0.5 × min(longest streak, 30) + 0.1 × min(active days, 100)
                  </li>
                  <li>
                    • R3 Collaboration (max 20.0): 0.25 × min(total PRs, 40) + 0.5 × min(90d reviews, 12) + 0.2 × min(total issues, 20)
                  </li>
                  <li>
                    • R4 Project Reach (max 15.0): sqrt(min(stars, 100)) + 0.15 × min(public repos, 20) + 0.2 × sqrt(min(followers, 100))
                  </li>
                  <li>
                    • R5 Account Age (max 10.0): 1.0 × min(account age years, 10)
                  </li>
                </ul>
                <p className="text-muted-foreground">
                  Each round is rounded to the nearest tenth and summed out of 100. When a player enables private contribution counts on their public GitHub profile, anonymized private &amp; org counts are included in their 1-year calendar.
                </p>
              </div>
            )}
          </div>
        </footer>
      </div>
    </>
  );
}

function ChampionshipFighterCorner({
  side,
  fighter,
  winner,
  instant,
}: {
  side: BattleSide;
  fighter: ScoredFighter;
  winner: BattleSuccessResponse["winner"];
  instant: boolean;
}) {
  const isWinner = winner === side;
  const isDraw = winner === "draw";
  const isLime = side === "left";

  return (
    <div
      className={cn(
        "min-w-0 space-y-3 rounded-xl border bg-background/60 p-3 transition-all sm:p-4",
        isLime
          ? "border-lime-400/35 bg-gradient-to-br from-lime-400/[0.08] to-transparent"
          : "border-violet-400/35 bg-gradient-to-bl from-violet-400/[0.08] to-transparent",
        isWinner &&
          isLime &&
          "arcade-shimmer arcade-card-lime border-lime-400 bg-lime-400/[0.12]",
        isWinner &&
          !isLime &&
          "arcade-shimmer arcade-card-violet border-violet-400 bg-violet-400/[0.12]",
      )}
    >
      <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
        <Avatar
          size="lg"
          className={cn(
            "size-10 shrink-0 ring-2 sm:size-13",
            isLime
              ? "ring-lime-400/80 shadow-[0_0_16px_-2px_rgba(163,230,53,0.65)]"
              : "ring-violet-400/80 shadow-[0_0_16px_-2px_rgba(167,139,250,0.65)]",
          )}
        >
          <AvatarImage src={fighter.avatarUrl} alt={`${fighter.login} avatar`} />
          <AvatarFallback className="font-mono text-xs">
            {initialsForFighter(fighter)}
          </AvatarFallback>
        </Avatar>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={cn(
                "font-mono text-[10px] font-semibold tracking-wider uppercase",
                isLime ? "text-lime-300" : "text-violet-300",
              )}
            >
              {isLime ? "P1 // Left" : "P2 // Right"}
            </span>
            {isWinner && (
              <Badge
                className={cn(
                  "font-arcade h-4 px-1.5 text-[8px] uppercase",
                  isLime
                    ? "bg-lime-400 text-zinc-950"
                    : "bg-violet-400 text-zinc-950",
                )}
              >
                Winner
              </Badge>
            )}
            {isDraw && (
              <Badge
                variant="secondary"
                className="font-arcade h-4 px-1.5 text-[8px] uppercase"
              >
                Draw
              </Badge>
            )}
          </div>

          <p className="truncate text-sm font-bold text-foreground sm:text-base">
            {fighter.name || `@${fighter.login}`}
          </p>

          <a
            href={fighter.url}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(
              "inline-flex max-w-full items-center gap-1 font-mono text-xs underline-offset-4 hover:underline",
              isLime ? "text-lime-300" : "text-violet-300",
            )}
          >
            <span className="truncate">@{fighter.login}</span>
            <ExternalLink className="size-3 shrink-0" aria-hidden="true" />
          </a>
        </div>
      </div>

      {/* Hero Score Display + Power Meter */}
      <div className="space-y-1.5 border-t border-border/50 pt-2.5">
        <div className="flex items-baseline gap-1.5">
          {instant || fighter.points.total === 0 ? (
            <span
              className={cn(
                "font-mono text-3xl font-bold tracking-tight tabular-nums sm:text-5xl",
                isLime
                  ? "text-lime-400 drop-shadow-[0_0_16px_rgba(163,230,53,0.45)]"
                  : "text-violet-400 drop-shadow-[0_0_16px_rgba(167,139,250,0.45)]",
              )}
            >
              {formatTenths(fighter.points.total)}
            </span>
          ) : (
            <NumberTicker
              value={fighter.points.total / 10}
              decimalPlaces={1}
              stiffness={190}
              damping={30}
              className={cn(
                "font-mono text-3xl font-bold tracking-tight sm:text-5xl",
                isLime
                  ? "text-lime-400 drop-shadow-[0_0_16px_rgba(163,230,53,0.45)] dark:text-lime-400"
                  : "text-violet-400 drop-shadow-[0_0_16px_rgba(167,139,250,0.45)] dark:text-violet-400",
              )}
            />
          )}
          <span className="font-mono text-xs text-muted-foreground">/ 100</span>
        </div>

        <div className="relative">
          <Progress
            value={Math.min(100, fighter.points.total / 10)}
            aria-label={`${fighter.login} total score`}
            className={cn(
              "h-2.5 rounded-sm bg-zinc-900",
              isLime
                ? "[&>[data-slot=progress-indicator]]:bg-lime-400"
                : "[&>[data-slot=progress-indicator]]:bg-violet-400",
            )}
          />
          <div
            className="meter-ticks pointer-events-none absolute inset-0 rounded-sm"
            aria-hidden="true"
          />
        </div>

        {fighter.telemetry && (
          <div className="flex flex-wrap items-center gap-1 pt-1 font-mono text-[10px] text-muted-foreground tabular-nums">
            <span className="rounded border border-border/70 bg-background/60 px-1.5 py-0.5">
              {fighter.telemetry.yearlyContributions.toLocaleString("en-US")} (1y)
            </span>
            <span className="rounded border border-border/70 bg-background/60 px-1.5 py-0.5">
              {fighter.telemetry.longestStreak.days}d streak
            </span>
            <span className="hidden rounded border border-border/70 bg-background/60 px-1.5 py-0.5 sm:inline-block">
              {fighter.telemetry.accountAge.label} OG
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
