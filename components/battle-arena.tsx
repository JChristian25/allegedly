"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import {
  ArrowLeftRight,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  Info,
  Play,
  RotateCcw,
  Shield,
  Trophy,
  Volume2,
  VolumeX,
} from "lucide-react";
import { playVictorySfx } from "@/lib/arcade-sfx";
import { validateBattleSearchParams } from "@/lib/handles";
import { saveRecentBattle } from "@/lib/history";
import { trackStatEvent } from "@/lib/stats-client";
import {
  BATTLE_MODE_CONFIGS,
  formatTenths,
  parseBattleMode,
} from "@/lib/scoring";
import type {
  BattleErrorResponse,
  BattleMode,
  BattleSide,
  BattleSuccessResponse,
  RoundKey,
  ScoredFighter,
} from "@/lib/types";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Confetti, type ConfettiRef } from "@/components/ui/confetti";
import { Input } from "@/components/ui/input";
import { NumberTicker } from "@/components/ui/number-ticker";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { BattleError } from "./battle-error";
import { BattleShowdown } from "./battle-showdown";
import { BattleSkeleton } from "./battle-skeleton";
import { LanguagesCard } from "./languages-card";
import { RadarChart } from "./radar-chart";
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

const UNSLOP_EASE = [0.22, 1, 0.36, 1] as const;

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

function validateClientSearchParams(queryEntries: Array<[string, string]>):
  | { ok: true; left: string; right: string; mode: BattleMode }
  | { ok: false; error: BattleErrorResponse; mode: BattleMode } {
  const params = new URLSearchParams(queryEntries);
  const inputValidation = validateBattleSearchParams(params);
  const modeValues = params.getAll("mode");

  if (modeValues.length > 1) {
    return {
      ok: false,
      mode: "standard",
      error: {
        code: "INVALID_INPUT",
        message: "Malformed query parameters: provide a single mode value.",
      },
    };
  }

  const modeResult = parseBattleMode(modeValues[0] ?? null);
  if (!modeResult.ok) {
    return {
      ok: false,
      mode: "standard",
      error: modeResult.error,
    };
  }

  if (!inputValidation.ok) {
    return {
      ok: false,
      mode: modeResult.mode,
      error: inputValidation.error,
    };
  }

  return {
    ok: true,
    left: inputValidation.left,
    right: inputValidation.right,
    mode: modeResult.mode,
  };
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
    () => validateClientSearchParams(queryEntries),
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
  const savedHistoryKeyRef = useRef<string | null>(null);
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
    if (validation.mode !== "standard") {
      apiParams.set("mode", validation.mode);
    }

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

  useEffect(() => {
    if (!battleData) return;
    trackStatEvent(
      "battle",
      `${battleData.fighters.left.login.toLowerCase()}:${battleData.fighters.right.login.toLowerCase()}:${battleData.mode}`,
    );
  }, [battleData]);

  const handleShowdownComplete = useCallback((animated: boolean) => {
    setAnimatedFinish(animated);
    setShowdownDone(true);
  }, []);

  useEffect(() => {
    if (!battleData || !isBoardVisible) return;

    const historyKey = `${battleData.fetchedAt}:${battleData.fighters.left.id}:${battleData.fighters.right.id}:${battleData.mode}`;
    if (savedHistoryKeyRef.current !== historyKey) {
      savedHistoryKeyRef.current = historyKey;
      saveRecentBattle({
        leftLogin: battleData.fighters.left.login,
        rightLogin: battleData.fighters.right.login,
        leftTotal: battleData.fighters.left.points.total,
        rightTotal: battleData.fighters.right.points.total,
        winner: battleData.winner,
        mode: battleData.mode,
        savedAt: battleData.fetchedAt,
      });
    }
  }, [battleData, isBoardVisible]);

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
        ? ["#a3e635", "#bef264", "#eef0f5"]
        : ["#fb923c", "#fdba74", "#eef0f5"];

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
            mode={validation.mode}
            onRetry={onRetry}
          />
        )}
      </>
    );
  }

  const data = fetchState.data;
  const { left, right } = data.fighters;
  const modeInfo = BATTLE_MODE_CONFIGS[data.mode];
  const isFlawless =
    data.winner !== "draw" && data.rounds.every((r) => r.winner === data.winner);
  const isKO = data.winner !== "draw" && data.verdict.margin >= 300;

  const swapParams = new URLSearchParams({
    left: right.login,
    right: left.login,
  });
  if (data.mode !== "standard") {
    swapParams.set("mode", data.mode);
  }
  const swapHref = `/battle?${swapParams.toString()}`;

  async function handleCopyMatchup() {
    const shareParams = new URLSearchParams({
      left: left.login,
      right: right.login,
    });
    if (data.mode !== "standard") {
      shareParams.set("mode", data.mode);
    }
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

  function handleJumpToRules() {
    setScoringOpen(true);
    document
      .getElementById("scoring-rules")
      ?.scrollIntoView({ behavior: instant ? "auto" : "smooth" });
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

  const winnerLogin = data.winner === "left" ? left.login : right.login;
  const verdictHeadline =
    data.winner === "draw"
      ? "Double K.O. · Draw"
      : isFlawless
        ? `Flawless victory · @${winnerLogin}`
        : isKO
          ? `K.O. · @${winnerLogin} wins`
          : `@${winnerLogin} wins`;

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

        {/* Top Broadcast Header */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
          <div className="space-y-1">
            <Link
              href="/"
              className="font-arcade inline-block text-base tracking-[-0.02em] text-foreground transition-opacity duration-150 hover:opacity-85 sm:text-lg"
            >
              ALLEGEDLY
            </Link>
            <p className="text-sm font-normal text-muted-foreground">
              Drop two handles, show the receipts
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
                  className="cursor-pointer rounded-lg font-mono text-xs font-normal transition-colors duration-150 active:scale-[0.98]"
                >
                  {sfxEnabled ? (
                    <Volume2
                      className="size-4 text-muted-foreground"
                      strokeWidth={1.5}
                      aria-hidden="true"
                    />
                  ) : (
                    <VolumeX
                      className="size-4 text-muted-foreground"
                      strokeWidth={1.5}
                      aria-hidden="true"
                    />
                  )}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleReplayShowdown}
                  className="cursor-pointer rounded-lg font-mono text-xs font-normal transition-colors duration-150 active:scale-[0.98]"
                >
                  <Play
                    className="size-4 text-muted-foreground"
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                  Replay showdown
                </Button>
              </>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleJumpToRules}
              className="cursor-pointer rounded-lg font-mono text-xs font-normal transition-colors duration-150 active:scale-[0.98]"
            >
              <Info
                className="size-4 text-muted-foreground"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              Scoring rules
            </Button>
            <Button
              asChild
              variant="outline"
              size="sm"
              className="rounded-lg font-mono text-xs font-normal transition-colors duration-150 active:scale-[0.98]"
            >
              <Link href={swapHref}>
                <ArrowLeftRight
                  className="size-4 text-muted-foreground"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                Swap sides
              </Link>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleCopyMatchup}
              className="cursor-pointer rounded-lg font-mono text-xs font-normal transition-colors duration-150 active:scale-[0.98]"
            >
              {copied ? (
                <>
                  <Check
                    className="size-4 text-lime-400"
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                  Copied
                </>
              ) : (
                <>
                  <Copy
                    className="size-4 text-muted-foreground"
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                  Copy matchup
                </>
              )}
            </Button>
            <Button
              asChild
              variant="secondary"
              size="sm"
              className="rounded-lg border border-border font-mono text-xs font-medium transition-colors duration-150 active:scale-[0.98]"
            >
              <Link href="/">
                <RotateCcw
                  className="size-4 text-muted-foreground"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                New battle
              </Link>
            </Button>
          </div>
        </header>

        {manualCopyUrl && (
          <div className="space-y-2 rounded-2xl border border-border bg-card p-4">
            <p className="text-xs text-muted-foreground">
              Clipboard access is unavailable. Copy this canonical matchup URL
            </p>
            <Input
              readOnly
              value={manualCopyUrl}
              aria-label="Canonical matchup URL"
              onFocus={(event) => event.currentTarget.select()}
              className="h-10 rounded-lg bg-[#07080d] font-mono text-xs"
            />
          </div>
        )}

        {/* Flattened Championship Hero Section */}
        <motion.section
          aria-label="Fighters, final score, and verdict"
          initial={instant ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: instant ? 0 : 0.3, ease: UNSLOP_EASE }}
          className="space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-medium text-foreground sm:text-xl">
                Final scoreboard
              </h1>
              <Badge
                variant="outline"
                className="font-mono text-xs font-normal text-muted-foreground"
              >
                {modeInfo.label}
              </Badge>
            </div>

            {/* 5-Round Match Strip */}
            <div
              className="flex flex-wrap items-center gap-1"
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
                    "rounded-md border px-2 py-1 font-mono text-xs font-medium",
                    round.winner === "left" &&
                      "border-lime-400/45 bg-lime-400/15 text-lime-300",
                    round.winner === "right" &&
                      "border-orange-400/45 bg-orange-400/15 text-orange-300",
                    round.winner === "draw" &&
                      "border-border bg-secondary text-muted-foreground",
                  )}
                >
                  {ROUND_SHORT_CODE[round.key]}
                </span>
              ))}
            </div>
          </div>

          {/* Side-by-side Top-Level Fighter Cards + VS Clash */}
          <div className="grid grid-cols-[1fr_auto_1fr] items-stretch gap-3 sm:gap-4">
            <ChampionshipFighterCorner
              side="left"
              fighter={left}
              winner={data.winner}
              instant={instant}
            />

            <div className="flex items-center justify-center" aria-hidden="true">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-full border border-border bg-[#07080d] font-mono text-xs font-semibold text-foreground sm:size-11">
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

          {/* Clean Verdict Banner */}
          <motion.div
            initial={instant ? false : { opacity: 0, scale: 0.99 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: instant ? 0 : 0.25, ease: UNSLOP_EASE }}
            className={cn(
              "rounded-2xl border p-4 sm:p-5",
              data.winner === "left" &&
                "border-lime-400/45 bg-[#161a26] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]",
              data.winner === "right" &&
                "border-orange-400/45 bg-[#161a26] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]",
              data.winner === "draw" && "border-border bg-card",
            )}
          >
            <div className="flex flex-wrap items-center gap-2">
              <Trophy
                className="size-4 shrink-0 text-muted-foreground"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              <span className="font-mono text-sm font-semibold text-foreground sm:text-base">
                {verdictHeadline}
              </span>
            </div>
            <p className="mt-2 text-sm font-normal text-muted-foreground">
              {data.verdict.summary}
            </p>
          </motion.div>
        </motion.section>

        {/* 5-Axis Stat Radar & Fighter Archetypes */}
        <RadarChart data={data} instant={instant} />

        {/* Most Used Languages */}
        <LanguagesCard left={left} right={right} />

        {/* 5 Scored Round Breakdown Cards */}
        <section aria-label="Battle rounds" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-6">
            <h2 className="text-sm font-medium text-foreground">
              Round receipts
            </h2>
            <span className="font-mono text-xs text-muted-foreground">
              {modeInfo.label} · 100.0 pts max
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

        {/* 53-Week Contribution Heatmaps */}
        <TelemetryShowcase left={left} right={right} instant={instant} />

        {/* Window Metadata & How Scoring Works */}
        <footer
          id="scoring-rules"
          className="space-y-3 rounded-2xl border border-border bg-card p-5 text-xs text-muted-foreground"
        >
          <div className="grid gap-2 sm:grid-cols-2">
            <div>
              <span className="font-mono text-foreground">
                90-day review window:{" "}
              </span>
              <span className="font-mono">
                {formatUtcTimestamp(data.window.from)} →{" "}
                {formatUtcTimestamp(data.window.to)}
              </span>
            </div>
            <div>
              <span className="font-mono text-foreground">Fetched at: </span>
              <span className="font-mono">{formatUtcTimestamp(data.fetchedAt)}</span>
            </div>
          </div>

          <div className="border-t border-border pt-3">
            <button
              type="button"
              aria-expanded={scoringOpen}
              aria-controls={scoringPanelId}
              onClick={() => setScoringOpen((prev) => !prev)}
              className="inline-flex cursor-pointer items-center gap-2 font-mono text-xs font-medium text-foreground transition-colors duration-150 hover:text-lime-300 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <Info
                className="size-4 text-muted-foreground"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              How scoring works ({modeInfo.label})
              {scoringOpen ? (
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
            </button>

            {scoringOpen && (
              <div id={scoringPanelId} className="mt-3 space-y-2 text-xs leading-relaxed">
                <ul className="space-y-1 font-mono text-foreground/90">
                  <li>
                    • R1 Contributions (max {formatTenths(modeInfo.caps.contributions)}): 1-year contributions scaled up to 600
                  </li>
                  <li>
                    • R2 Streaks &amp; Consistency (max {formatTenths(modeInfo.caps.consistency)}): longest streak (up to 30d) + active days (up to 100d)
                  </li>
                  <li>
                    • R3 Collaboration (max {formatTenths(modeInfo.caps.collaboration)}): total PRs (40) + 90d reviews (12) + total issues (20)
                  </li>
                  <li>
                    • R4 Project Reach (max {formatTenths(modeInfo.caps.reach)}): stars earned (100) + public repos (20) + followers (100)
                  </li>
                  <li>
                    • R5 Account Age (max {formatTenths(modeInfo.caps.tenure)}): GitHub account age up to 10 years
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
        "min-w-0 space-y-3 rounded-2xl border p-4 transition-colors duration-150 sm:p-5",
        isWinner
          ? cn(
              "bg-[#161a26] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]",
              isLime ? "border-lime-400/50" : "border-orange-400/50",
            )
          : "border-border bg-card",
      )}
    >
      <div className="flex min-w-0 items-center gap-3">
        <Avatar
          size="lg"
          className={cn(
            "size-10 shrink-0 ring-2 sm:size-12",
            isLime ? "ring-lime-400" : "ring-orange-400",
          )}
        >
          <AvatarImage src={fighter.avatarUrl} alt={`${fighter.login} avatar`} />
          <AvatarFallback className="font-mono text-xs">
            {initialsForFighter(fighter)}
          </AvatarFallback>
        </Avatar>

        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={cn(
                "font-mono text-xs font-medium",
                isLime ? "text-lime-300" : "text-orange-300",
              )}
            >
              {isLime ? "P1 · Left" : "P2 · Right"}
            </span>
            {isWinner && (
              <Badge
                className={cn(
                  "h-5 rounded-md px-2 font-mono text-xs font-medium",
                  isLime
                    ? "bg-lime-400 text-[#0b0d14]"
                    : "bg-orange-400 text-[#0b0d14]",
                )}
              >
                Winner
              </Badge>
            )}
            {isDraw && (
              <Badge
                variant="secondary"
                className="h-5 rounded-md px-2 font-mono text-xs font-medium"
              >
                Draw
              </Badge>
            )}
          </div>

          <p className="truncate text-sm font-medium text-foreground sm:text-base">
            {fighter.name || `@${fighter.login}`}
          </p>

          <a
            href={fighter.url}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(
              "inline-flex max-w-full items-center gap-1 font-mono text-xs underline-offset-4 hover:underline",
              isLime ? "text-lime-300" : "text-orange-300",
            )}
          >
            <span className="truncate">@{fighter.login}</span>
            <ExternalLink
              className="size-3 shrink-0 text-muted-foreground"
              strokeWidth={1.5}
              aria-hidden="true"
            />
          </a>

          <div>
            <span className="mt-1 inline-flex max-w-full items-center gap-2 rounded-md bg-[#07080d] px-2 py-1 font-mono text-xs font-normal text-foreground">
              <Shield
                className="size-4 shrink-0 text-muted-foreground"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              <span className="truncate">{fighter.archetype.title}</span>
            </span>
          </div>
        </div>
      </div>

      {/* Hero Score Display + Power Meter */}
      <div className="space-y-2 border-t border-border pt-3">
        <div className="flex items-baseline gap-2">
          {instant || fighter.points.total === 0 ? (
            <span
              className={cn(
                "font-mono text-3xl font-medium tracking-tight tabular-nums sm:text-5xl",
                isLime ? "text-lime-400" : "text-orange-400",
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
                "font-mono text-3xl font-medium tracking-tight sm:text-5xl",
                isLime
                  ? "text-lime-400 dark:text-lime-400"
                  : "text-orange-400 dark:text-orange-400",
              )}
            />
          )}
          <span className="font-mono text-xs text-muted-foreground">/ 100</span>
        </div>

        <Progress
          value={Math.min(100, fighter.points.total / 10)}
          aria-label={`${fighter.login} total score`}
          className={cn(
            "h-2 rounded border border-border bg-[#07080d]",
            isLime
              ? "[&>[data-slot=progress-indicator]]:bg-lime-400"
              : "[&>[data-slot=progress-indicator]]:bg-orange-400",
          )}
        />
      </div>
    </div>
  );
}
