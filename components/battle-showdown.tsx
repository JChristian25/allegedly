"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Activity,
  ChevronLeft,
  ChevronRight,
  Clock,
  FastForward,
  Flame,
  GitPullRequest,
  Pause,
  Play,
  Star,
  Swords,
  Volume2,
  VolumeX,
} from "lucide-react";
import { playClashSfx, playSlashSfx, playSmackSfx } from "@/lib/arcade-sfx";
import { BATTLE_MODE_CONFIGS, formatTenths } from "@/lib/scoring";
import type {
  BattleSuccessResponse,
  RoundKey,
  RoundResult,
  ScoredFighter,
} from "@/lib/types";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface BattleShowdownProps {
  data: BattleSuccessResponse;
  sfxEnabled: boolean;
  onToggleSfx: () => void;
  onComplete: (animatedWin: boolean) => void;
}

type CombatPhase = "windup" | "impact" | "settled";

interface CombatMoveConfig {
  code: string;
  normalWord: string;
  heavyWord: string;
  sfx: "slash" | "smack";
  variant: "hack" | "slash" | "smack" | "crit" | "ko";
  subtitle: string;
  icon: ReactNode;
}

const UNSLOP_EASE = [0.22, 1, 0.36, 1] as const;

const ROUND_MOVES: Record<RoundKey, CombatMoveConfig> = {
  contributions: {
    code: "R1",
    normalWord: "HACK",
    heavyWord: "OVERLOAD",
    sfx: "slash",
    variant: "hack",
    subtitle: "1-year contribution activity",
    icon: (
      <Activity
        className="size-4 text-muted-foreground"
        strokeWidth={1.5}
        aria-hidden="true"
      />
    ),
  },
  consistency: {
    code: "R2",
    normalWord: "SLASH",
    heavyWord: "BLAZE",
    sfx: "slash",
    variant: "slash",
    subtitle: "Longest streak & active days",
    icon: (
      <Flame
        className="size-4 text-muted-foreground"
        strokeWidth={1.5}
        aria-hidden="true"
      />
    ),
  },
  collaboration: {
    code: "R3",
    normalWord: "SMACK",
    heavyWord: "MERGE",
    sfx: "smack",
    variant: "smack",
    subtitle: "All-time PRs, issues & 90d reviews",
    icon: (
      <GitPullRequest
        className="size-4 text-muted-foreground"
        strokeWidth={1.5}
        aria-hidden="true"
      />
    ),
  },
  reach: {
    code: "R4",
    normalWord: "STAR CRIT",
    heavyWord: "HYPER CRIT",
    sfx: "slash",
    variant: "crit",
    subtitle: "Owned stars, repos & followers",
    icon: (
      <Star
        className="size-4 text-muted-foreground"
        strokeWidth={1.5}
        aria-hidden="true"
      />
    ),
  },
  tenure: {
    code: "R5",
    normalWord: "OG SMACK",
    heavyWord: "VETERAN K.O.",
    sfx: "smack",
    variant: "ko",
    subtitle: "GitHub account age & tenure",
    icon: (
      <Clock
        className="size-4 text-muted-foreground"
        strokeWidth={1.5}
        aria-hidden="true"
      />
    ),
  },
};

function initialsForFighter(fighter: ScoredFighter): string {
  const source = (fighter.name || fighter.login).trim();
  return source.slice(0, 2).toUpperCase() || "GH";
}

function getRoundHeroStats(
  roundKey: RoundKey,
  fighter: ScoredFighter,
): { primary: string; caption: string; sub: string } {
  const m = fighter.metrics;
  const t = fighter.telemetry;

  switch (roundKey) {
    case "contributions":
      return {
        primary: m.yearlyContributions.toLocaleString("en-US"),
        caption: "1-yr contributions",
        sub: t?.includesPrivateContributions
          ? `${m.commits90d} public (90d) + private`
          : `${m.commits90d} public commits (90d)`,
      };
    case "consistency":
      return {
        primary: `${m.longestStreakDays}d`,
        caption: "longest streak",
        sub: `${m.activeDays} active · ${m.currentStreakDays}d current`,
      };
    case "collaboration":
      return {
        primary: `${m.allTimePullRequests.toLocaleString("en-US")} PRs`,
        caption: "all-time PRs",
        sub: `${m.reviews90d} reviews · ${m.allTimeIssues} issues`,
      };
    case "reach":
      return {
        primary: `${m.stars.toLocaleString("en-US")} stars`,
        caption: "stars earned",
        sub: `${m.publicRepos} repos · ${m.followers.toLocaleString("en-US")} followers`,
      };
    case "tenure":
      return {
        primary: t?.accountAge.label ?? `${Math.floor(m.accountAgeDays / 365)}y`,
        caption: `Joined ${t?.accountAge.joinedYear ?? ""}`.trim(),
        sub: `${m.accountAgeDays.toLocaleString("en-US")} days on GitHub`,
      };
  }
}

function computeRoundDamage(round: RoundResult): number {
  if (round.winner === "draw") return 0;
  const ratio = round.maxPoints > 0 ? round.margin / round.maxPoints : 0;
  return Math.max(8, Math.min(26, Math.round(9 + ratio * 17)));
}

function computeHealthBars(rounds: RoundResult[], resolvedCount: number) {
  let leftHp = 100;
  let rightHp = 100;

  for (let i = 0; i < resolvedCount; i += 1) {
    const r = rounds[i];
    if (!r) continue;
    const dmg = computeRoundDamage(r);
    if (r.winner === "left") {
      rightHp = Math.max(4, rightHp - dmg);
    } else if (r.winner === "right") {
      leftHp = Math.max(4, leftHp - dmg);
    }
  }

  return { leftHp, rightHp };
}

function computeComboStreak(rounds: RoundResult[], roundIndex: number): number {
  const current = rounds[roundIndex - 1];
  if (!current || current.winner === "draw") return 0;

  let streak = 0;
  for (let i = roundIndex - 1; i >= 0; i -= 1) {
    if (rounds[i]?.winner === current.winner) {
      streak += 1;
    } else {
      break;
    }
  }
  return streak;
}

export function BattleShowdown({
  data,
  sfxEnabled,
  onToggleSfx,
  onComplete,
}: BattleShowdownProps) {
  const { left, right } = data.fighters;
  const totalSteps = data.rounds.length;
  const modeInfo = BATTLE_MODE_CONFIGS[data.mode];

  const [step, setStep] = useState(0);
  const [autoPlay, setAutoPlay] = useState(true);
  const [impactedRounds, setImpactedRounds] = useState(0);

  const jumpToStep = useCallback((targetStep: number, pauseAutoPlay: boolean) => {
    if (pauseAutoPlay) {
      setAutoPlay(false);
    }
    setImpactedRounds(Math.max(0, targetStep - 1));
    setStep(targetStep);
  }, []);

  useEffect(() => {
    if (!autoPlay) return;

    const delayMs = step === 0 ? 1150 : 2850;
    const timer = setTimeout(() => {
      if (step < totalSteps) {
        setStep((prev) => prev + 1);
      } else {
        onComplete(true);
      }
    }, delayMs);

    return () => clearTimeout(timer);
  }, [autoPlay, step, totalSteps, onComplete]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable ||
          target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT")
      ) {
        return;
      }

      if (event.code === "Space") {
        event.preventDefault();
        setAutoPlay((prev) => !prev);
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        jumpToStep(Math.max(0, step - 1), true);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        if (step < totalSteps) {
          jumpToStep(step + 1, false);
        } else {
          onComplete(true);
        }
      } else if (event.key.toLowerCase() === "m") {
        event.preventDefault();
        onToggleSfx();
      } else if (event.key === "Escape") {
        event.preventDefault();
        onComplete(false);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [step, totalSteps, jumpToStep, onComplete, onToggleSfx]);

  const resolvedRounds = step === 0 ? 0 : Math.max(impactedRounds, step - 1);
  const { leftHp, rightHp } = computeHealthBars(data.rounds, resolvedRounds);

  const runningLeftTenths = data.rounds
    .slice(0, resolvedRounds)
    .reduce((sum, round) => sum + round.leftPoints, 0);
  const runningRightTenths = data.rounds
    .slice(0, resolvedRounds)
    .reduce((sum, round) => sum + round.rightPoints, 0);

  const activeRound: RoundResult | null =
    step >= 1 && step <= totalSteps ? data.rounds[step - 1] : null;
  const comboCount = step >= 1 ? computeComboStreak(data.rounds, step) : 0;

  const isFlawless =
    data.winner !== "draw" && data.rounds.every((r) => r.winner === data.winner);
  const isKO = data.winner !== "draw" && data.verdict.margin >= 300;
  const finisherTag: "flawless" | "ko" | null =
    step === totalSteps &&
    activeRound !== null &&
    activeRound.winner === data.winner
      ? isFlawless
        ? "flawless"
        : isKO
          ? "ko"
          : null
      : null;

  return (
    <div className="mx-auto flex min-h-[85svh] w-full max-w-4xl flex-col justify-center space-y-6 px-4 py-6 sm:px-6">
      {/* Top Broadcast Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Swords
            className="size-4 text-muted-foreground"
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <span className="font-arcade text-xs text-foreground">
            ALLEGEDLY
          </span>
          <span className="hidden text-xs text-muted-foreground sm:inline">
            Combat ring
          </span>
          <Badge variant="outline" className="font-mono text-xs font-medium text-muted-foreground">
            {modeInfo.label}
          </Badge>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onToggleSfx}
            aria-label={sfxEnabled ? "Mute arcade sound effects" : "Enable arcade sound effects"}
            className="cursor-pointer rounded-lg font-mono text-xs font-normal whitespace-nowrap transition-colors duration-150 active:scale-[0.98]"
          >
            {sfxEnabled ? (
              <>
                <Volume2
                  className="size-4 text-muted-foreground"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                SFX on
              </>
            ) : (
              <>
                <VolumeX
                  className="size-4 text-muted-foreground"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                SFX off
              </>
            )}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onComplete(false)}
            className="cursor-pointer rounded-lg font-mono text-xs font-normal whitespace-nowrap transition-colors duration-150 active:scale-[0.98]"
          >
            <FastForward
              className="size-4 text-muted-foreground"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <span className="sm:hidden">Skip</span>
            <span className="hidden sm:inline">Skip to board</span>
          </Button>
        </div>
      </div>

      {/* Broadcast Health-Bar HUD */}
      <div className="rounded-2xl border border-border bg-card p-4 sm:p-5">
        <div className="grid grid-cols-2 items-center gap-3 md:grid-cols-[1fr_auto_1fr] md:gap-4">
          {/* P1 Health + Score */}
          <div className="order-1 min-w-0 space-y-2">
            <div className="flex items-baseline justify-between gap-2">
              <span className="truncate font-mono text-xs font-medium text-lime-300">
                @{left.login}
              </span>
              <span className="shrink-0 font-mono text-sm font-semibold text-lime-400 tabular-nums sm:text-base">
                {formatTenths(runningLeftTenths)}
                <span className="text-xs font-normal text-muted-foreground"> pts</span>
              </span>
            </div>
            <div
              className="relative h-3 w-full overflow-hidden rounded border border-border bg-[#07080d]"
              aria-label={`${left.login} health ${leftHp}%`}
            >
              {/* Delayed crimson damage trail */}
              <div
                style={{ transform: `scaleX(${leftHp / 100})` }}
                className="absolute inset-0 origin-right bg-[#e5484d]/75 transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
              />
              {/* Solid P1 lime HP bar */}
              <div
                style={{ transform: `scaleX(${leftHp / 100})` }}
                className="absolute inset-0 origin-right bg-lime-400 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
              />
            </div>
            <div className="flex justify-between font-mono text-xs text-muted-foreground tabular-nums">
              <span>P1 · Lime</span>
              <span>HP {leftHp}%</span>
            </div>
          </div>

          {/* Center Round Pips */}
          <div className="order-3 col-span-2 flex flex-wrap items-center justify-center gap-2 border-t border-border pt-3 md:order-2 md:col-span-1 md:flex-col md:border-t-0 md:pt-0">
            <span className="font-mono text-xs font-medium text-foreground">
              {step === 0 ? "Ready" : `R${step}/0${totalSteps}`}
            </span>
            <div className="flex items-center gap-1" role="tablist" aria-label="Showdown rounds">
              {data.rounds.map((round, idx) => {
                const roundStep = idx + 1;
                const isCurrent = step === roundStep;
                const isDone = step > roundStep;
                return (
                  <button
                    key={round.key}
                    type="button"
                    role="tab"
                    aria-selected={isCurrent}
                    aria-label={`Jump to Round ${roundStep}: ${round.label}`}
                    onClick={() => jumpToStep(roundStep, true)}
                    className={cn(
                      "cursor-pointer rounded-md px-2 py-1 font-mono text-xs font-medium transition-colors duration-150",
                      isCurrent &&
                        "bg-[#eef0f5] font-semibold text-[#0b0d14]",
                      isDone && "bg-secondary text-foreground",
                      !isCurrent &&
                        !isDone &&
                        "bg-[#07080d] text-muted-foreground hover:text-foreground",
                    )}
                  >
                    R{roundStep}
                  </button>
                );
              })}
            </div>
          </div>

          {/* P2 Health + Score */}
          <div className="order-2 min-w-0 space-y-2 md:order-3">
            <div className="flex items-baseline justify-between gap-2">
              <span className="shrink-0 font-mono text-sm font-semibold text-orange-400 tabular-nums sm:text-base">
                {formatTenths(runningRightTenths)}
                <span className="text-xs font-normal text-muted-foreground"> pts</span>
              </span>
              <span className="truncate font-mono text-xs font-medium text-orange-300">
                @{right.login}
              </span>
            </div>
            <div
              className="relative h-3 w-full overflow-hidden rounded border border-border bg-[#07080d]"
              aria-label={`${right.login} health ${rightHp}%`}
            >
              {/* Delayed crimson damage trail */}
              <div
                style={{ transform: `scaleX(${rightHp / 100})` }}
                className="absolute inset-0 origin-left bg-[#e5484d]/75 transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
              />
              {/* Solid P2 orange HP bar */}
              <div
                style={{ transform: `scaleX(${rightHp / 100})` }}
                className="absolute inset-0 origin-left bg-orange-400 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
              />
            </div>
            <div className="flex justify-between font-mono text-xs text-muted-foreground tabular-nums">
              <span>HP {rightHp}%</span>
              <span>P2 · Orange</span>
            </div>
          </div>
        </div>
      </div>

      {/* Main 2D Combat Stage */}
      <AnimatePresence mode="wait">
        {step === 0 || !activeRound ? (
          <motion.section
            key="intro"
            aria-label="Fighters introduction"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.32, ease: UNSLOP_EASE }}
            className="space-y-6 py-4"
          >
            <h1 className="text-center text-lg font-medium text-foreground sm:text-xl">
              Challengers enter the ring
            </h1>

            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 sm:gap-6">
              <motion.div
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.36, ease: UNSLOP_EASE }}
                className="flex flex-col items-center gap-2 rounded-2xl border border-border bg-card p-5 text-center"
              >
                <Avatar className="size-16 ring-2 ring-lime-400 sm:size-20">
                  <AvatarImage src={left.avatarUrl} alt={`${left.login} avatar`} />
                  <AvatarFallback className="font-mono text-sm">
                    {initialsForFighter(left)}
                  </AvatarFallback>
                </Avatar>
                <span className="font-mono text-xs font-medium text-lime-300">
                  P1 · Lime
                </span>
                <p className="max-w-full truncate text-sm font-semibold text-foreground sm:text-base">
                  {left.name || `@${left.login}`}
                </p>
                <p className="max-w-full truncate font-mono text-xs text-muted-foreground">
                  @{left.login}
                </p>
              </motion.div>

              <div className="flex size-11 items-center justify-center rounded-full border border-border bg-[#07080d] font-mono text-xs font-semibold text-foreground sm:size-12">
                VS
              </div>

              <motion.div
                initial={{ opacity: 0, x: 12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.36, ease: UNSLOP_EASE }}
                className="flex flex-col items-center gap-2 rounded-2xl border border-border bg-card p-5 text-center"
              >
                <Avatar className="size-16 ring-2 ring-orange-400 sm:size-20">
                  <AvatarImage src={right.avatarUrl} alt={`${right.login} avatar`} />
                  <AvatarFallback className="font-mono text-sm">
                    {initialsForFighter(right)}
                  </AvatarFallback>
                </Avatar>
                <span className="font-mono text-xs font-medium text-orange-300">
                  P2 · Orange
                </span>
                <p className="max-w-full truncate text-sm font-semibold text-foreground sm:text-base">
                  {right.name || `@${right.login}`}
                </p>
                <p className="max-w-full truncate font-mono text-xs text-muted-foreground">
                  @{right.login}
                </p>
              </motion.div>
            </div>

            <p className="text-center font-mono text-xs text-muted-foreground">
              Ready to fight
            </p>
          </motion.section>
        ) : (
          <CombatRoundStage
            key={activeRound.key}
            round={activeRound}
            roundIndex={step}
            totalRounds={totalSteps}
            comboCount={comboCount}
            finisherTag={finisherTag}
            left={left}
            right={right}
            sfxEnabled={sfxEnabled}
            onImpact={() => setImpactedRounds((prev) => Math.max(prev, step))}
          />
        )}
      </AnimatePresence>

      {/* Combat Controls Footer */}
      <div className="space-y-3 border-t border-border pt-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={step === 0}
            onClick={() => jumpToStep(Math.max(0, step - 1), true)}
            className="cursor-pointer rounded-lg font-mono text-xs font-medium transition-colors duration-150 active:scale-[0.98]"
          >
            <ChevronLeft className="size-4" strokeWidth={1.5} aria-hidden="true" />
            Prev
          </Button>

          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setAutoPlay((prev) => !prev)}
            className="cursor-pointer rounded-lg font-mono text-xs font-medium transition-colors duration-150 active:scale-[0.98]"
          >
            {autoPlay ? (
              <>
                <Pause className="size-4" strokeWidth={1.5} aria-hidden="true" />
                Pause auto-play
              </>
            ) : (
              <>
                <Play className="size-4" strokeWidth={1.5} aria-hidden="true" />
                Resume auto-play
              </>
            )}
          </Button>

          <Button
            type="button"
            size="sm"
            onClick={() => {
              if (step < totalSteps) {
                jumpToStep(step + 1, false);
              } else {
                onComplete(true);
              }
            }}
            className="cursor-pointer rounded-lg bg-[#eef0f5] font-mono text-xs font-medium text-[#0b0d14] shadow-[inset_0_1px_0_rgba(255,255,255,0.4)] transition-[background-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-white active:scale-[0.98]"
          >
            {step === totalSteps ? "Final verdict" : "Next round"}
            <ChevronRight className="size-4" strokeWidth={1.5} aria-hidden="true" />
          </Button>
        </div>

        <p className="text-center font-mono text-xs text-muted-foreground">
          Shortcuts:{" "}
          <kbd className="rounded border border-border bg-secondary px-2 py-1 text-foreground">
            Space
          </kbd>{" "}
          Pause ·{" "}
          <kbd className="rounded border border-border bg-secondary px-2 py-1 text-foreground">
            ←
          </kbd>
          /
          <kbd className="rounded border border-border bg-secondary px-2 py-1 text-foreground">
            →
          </kbd>{" "}
          Step ·{" "}
          <kbd className="rounded border border-border bg-secondary px-2 py-1 text-foreground">
            M
          </kbd>{" "}
          SFX ·{" "}
          <kbd className="rounded border border-border bg-secondary px-2 py-1 text-foreground">
            Esc
          </kbd>{" "}
          Skip
        </p>
      </div>
    </div>
  );
}

function CombatRoundStage({
  round,
  roundIndex,
  totalRounds,
  comboCount,
  finisherTag,
  left,
  right,
  sfxEnabled,
  onImpact,
}: {
  round: RoundResult;
  roundIndex: number;
  totalRounds: number;
  comboCount: number;
  finisherTag: "flawless" | "ko" | null;
  left: ScoredFighter;
  right: ScoredFighter;
  sfxEnabled: boolean;
  onImpact: () => void;
}) {
  const [phase, setPhase] = useState<CombatPhase>("windup");
  const move = ROUND_MOVES[round.key];
  const leftHero = getRoundHeroStats(round.key, left);
  const rightHero = getRoundHeroStats(round.key, right);

  useEffect(() => {
    const t1 = setTimeout(() => {
      setPhase("impact");
      onImpact();
      if (round.winner === "draw") {
        playClashSfx(sfxEnabled);
      } else if (move.sfx === "slash") {
        playSlashSfx(sfxEnabled);
      } else {
        playSmackSfx(sfxEnabled);
      }
    }, 400);

    const t2 = setTimeout(() => {
      setPhase("settled");
    }, 1050);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const isHeavy = round.maxPoints > 0 && round.margin >= round.maxPoints * 0.45;
  const calloutWord =
    round.winner === "draw"
      ? "CLASH"
      : finisherTag === "flawless"
        ? "FLAWLESS"
        : finisherTag === "ko"
          ? "K.O."
          : isHeavy
            ? move.heavyWord
            : move.normalWord;
  const damage = computeRoundDamage(round);

  const isImpacting = phase === "impact";
  const hasImpacted = phase === "impact" || phase === "settled";
  const leftAttacked = round.winner === "left";
  const rightAttacked = round.winner === "right";
  const isDraw = round.winner === "draw";

  const combined = round.leftPoints + round.rightPoints;
  let leftShare = 50;
  if (combined > 0) {
    const rawShare = (round.leftPoints / combined) * 100;
    if (round.leftPoints > 0 && round.rightPoints > 0) {
      leftShare = Math.min(90, Math.max(10, rawShare));
    } else {
      leftShare = rawShare;
    }
  }

  return (
    <motion.section
      aria-label={`Round ${roundIndex}: ${round.label}`}
      initial={{ opacity: 0, y: 10 }}
      animate={
        isImpacting
          ? {
              opacity: 1,
              y: [0, 3, -3, 2, 0],
              x: [0, -6, 6, -3, 2, 0],
            }
          : { opacity: 1, y: 0, x: 0 }
      }
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: isImpacting ? 0.32 : 0.25, ease: UNSLOP_EASE }}
      className="space-y-5"
    >
      {/* Top Round Banner */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-md border border-border bg-secondary px-2 py-1 font-mono text-xs font-medium text-foreground">
            Round {roundIndex} of {totalRounds}
          </span>
          {move.icon}
          <h2 className="text-lg font-medium text-foreground sm:text-xl">
            {round.label}
          </h2>
        </div>
        <span className="font-mono text-xs text-muted-foreground">
          {move.subtitle}
        </span>
      </div>

      {/* Combat Ring Fighter Duel (unclipped floating popups) */}
      <div className="relative grid grid-cols-2 items-stretch gap-3 pt-4 sm:gap-5">
        {/* LEFT FIGHTER */}
        <motion.div
          animate={
            isImpacting && leftAttacked
              ? { x: [0, 28, 0], scale: [1, 1.05, 1], rotate: [0, 2, 0] }
              : isImpacting && rightAttacked
                ? { x: [0, -14, 4, 0], rotate: [0, -4, 1, 0] }
                : isImpacting && isDraw
                  ? { x: [0, 14, 0] }
                  : { x: 0, scale: 1, rotate: 0 }
          }
          transition={{ duration: 0.34, ease: UNSLOP_EASE }}
          className={cn(
            "relative flex flex-col justify-between gap-3 overflow-visible rounded-2xl border p-4 sm:p-5",
            hasImpacted && leftAttacked
              ? "border-lime-400/50 bg-[#161a26] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
              : "border-border bg-card",
          )}
        >
          {/* Defender Hit-Flash when Left takes a hit */}
          {isImpacting && rightAttacked && (
            <div
              className="hit-flash-overlay pointer-events-none absolute inset-0 rounded-2xl bg-[#e5484d]/30 ring-2 ring-rose-300"
              aria-hidden="true"
            />
          )}

          {/* Floating Combat Popups */}
          {hasImpacted && leftAttacked && (
            <motion.span
              initial={{ opacity: 0, y: 8, scale: 0.9 }}
              animate={{ opacity: [0, 1, 1], y: [8, -12, -16], scale: [0.9, 1.04, 1] }}
              transition={{ duration: 0.45, ease: UNSLOP_EASE }}
              className="pointer-events-none absolute -top-3 right-2 z-20 rounded-md bg-lime-400 px-2 py-1 font-mono text-xs font-semibold whitespace-nowrap text-[#0b0d14] sm:right-3"
            >
              +{formatTenths(round.leftPoints)} pts
            </motion.span>
          )}
          {hasImpacted && leftAttacked && comboCount >= 2 && (
            <motion.span
              initial={{ opacity: 0, scale: 0.85, rotate: -6 }}
              animate={{ opacity: 1, scale: 1, rotate: -4 }}
              transition={{ duration: 0.25, ease: UNSLOP_EASE }}
              className="pointer-events-none absolute -top-3 left-2 z-20 rounded-md border border-amber-300 bg-amber-400 px-2 py-1 font-mono text-xs font-semibold whitespace-nowrap text-[#0b0d14] sm:left-3"
            >
              {comboCount}x combo
            </motion.span>
          )}
          {hasImpacted && rightAttacked && (
            <motion.span
              initial={{ opacity: 0, y: 8, scale: 0.9 }}
              animate={{ opacity: [0, 1, 1], y: [8, -12, -16], scale: [0.9, 1.02, 1] }}
              transition={{ duration: 0.45, ease: UNSLOP_EASE }}
              className="pointer-events-none absolute -top-3 left-2 z-20 rounded-md bg-[#991b1b] px-2 py-1 font-mono text-xs font-semibold whitespace-nowrap text-[#eef0f5] sm:left-3"
            >
              -{damage} HP
            </motion.span>
          )}

          <div className="flex items-center gap-3">
            <Avatar className="size-10 shrink-0 ring-2 ring-lime-400/80 sm:size-12">
              <AvatarImage src={left.avatarUrl} alt={`${left.login} avatar`} />
              <AvatarFallback className="font-mono text-xs">
                {initialsForFighter(left)}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <p className="truncate font-mono text-xs font-medium text-lime-300 sm:text-sm">
                @{left.login}
              </p>
              <p className="truncate text-xs text-muted-foreground">
                {leftHero.caption}
              </p>
            </div>
          </div>

          <div className="space-y-1">
            <p className="font-mono text-2xl font-medium tracking-tight text-foreground tabular-nums sm:text-4xl">
              {leftHero.primary}
            </p>
            <p className="font-mono text-xs text-muted-foreground">
              {leftHero.sub}
            </p>
          </div>
        </motion.div>

        {/* RIGHT FIGHTER */}
        <motion.div
          animate={
            isImpacting && rightAttacked
              ? { x: [0, -28, 0], scale: [1, 1.05, 1], rotate: [0, -2, 0] }
              : isImpacting && leftAttacked
                ? { x: [0, 14, -4, 0], rotate: [0, 4, -1, 0] }
                : isImpacting && isDraw
                  ? { x: [0, -14, 0] }
                  : { x: 0, scale: 1, rotate: 0 }
          }
          transition={{ duration: 0.34, ease: UNSLOP_EASE }}
          className={cn(
            "relative flex flex-col justify-between gap-3 overflow-visible rounded-2xl border p-4 sm:p-5",
            hasImpacted && rightAttacked
              ? "border-orange-400/50 bg-[#161a26] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
              : "border-border bg-card",
          )}
        >
          {/* Defender Hit-Flash when Right takes a hit */}
          {isImpacting && leftAttacked && (
            <div
              className="hit-flash-overlay pointer-events-none absolute inset-0 rounded-2xl bg-[#e5484d]/30 ring-2 ring-rose-300"
              aria-hidden="true"
            />
          )}

          {/* Floating Combat Popups */}
          {hasImpacted && rightAttacked && (
            <motion.span
              initial={{ opacity: 0, y: 8, scale: 0.9 }}
              animate={{ opacity: [0, 1, 1], y: [8, -12, -16], scale: [0.9, 1.04, 1] }}
              transition={{ duration: 0.45, ease: UNSLOP_EASE }}
              className="pointer-events-none absolute -top-3 left-2 z-20 rounded-md bg-orange-400 px-2 py-1 font-mono text-xs font-semibold whitespace-nowrap text-[#0b0d14] sm:left-3"
            >
              +{formatTenths(round.rightPoints)} pts
            </motion.span>
          )}
          {hasImpacted && rightAttacked && comboCount >= 2 && (
            <motion.span
              initial={{ opacity: 0, scale: 0.85, rotate: 6 }}
              animate={{ opacity: 1, scale: 1, rotate: 4 }}
              transition={{ duration: 0.25, ease: UNSLOP_EASE }}
              className="pointer-events-none absolute -top-3 right-2 z-20 rounded-md border border-amber-300 bg-amber-400 px-2 py-1 font-mono text-xs font-semibold whitespace-nowrap text-[#0b0d14] sm:right-3"
            >
              {comboCount}x combo
            </motion.span>
          )}
          {hasImpacted && leftAttacked && (
            <motion.span
              initial={{ opacity: 0, y: 8, scale: 0.9 }}
              animate={{ opacity: [0, 1, 1], y: [8, -12, -16], scale: [0.9, 1.02, 1] }}
              transition={{ duration: 0.45, ease: UNSLOP_EASE }}
              className="pointer-events-none absolute -top-3 right-2 z-20 rounded-md bg-[#991b1b] px-2 py-1 font-mono text-xs font-semibold whitespace-nowrap text-[#eef0f5] sm:right-3"
            >
              -{damage} HP
            </motion.span>
          )}

          <div className="flex items-center justify-end gap-3 text-right">
            <div className="min-w-0">
              <p className="truncate font-mono text-xs font-medium text-orange-300 sm:text-sm">
                @{right.login}
              </p>
              <p className="truncate text-xs text-muted-foreground">
                {rightHero.caption}
              </p>
            </div>
            <Avatar className="size-10 shrink-0 ring-2 ring-orange-400/80 sm:size-12">
              <AvatarImage src={right.avatarUrl} alt={`${right.login} avatar`} />
              <AvatarFallback className="font-mono text-xs">
                {initialsForFighter(right)}
              </AvatarFallback>
            </Avatar>
          </div>

          <div className="space-y-1 text-right">
            <p className="font-mono text-2xl font-medium tracking-tight text-foreground tabular-nums sm:text-4xl">
              {rightHero.primary}
            </p>
            <p className="font-mono text-xs text-muted-foreground">
              {rightHero.sub}
            </p>
          </div>
        </motion.div>

        {/* Animated SVG Slash / Starburst FX + Comic Callout Stamp */}
        {hasImpacted && (
          <CombatImpactOverlay
            winner={round.winner}
            variant={isDraw ? "clash" : move.variant}
            callout={calloutWord}
            isImpacting={isImpacting}
          />
        )}
      </div>

      {/* GPU scaleX Tug-of-War Beam Clash */}
      <div className="space-y-3">
        <div className="relative h-4 w-full overflow-hidden rounded-full border border-border bg-orange-400">
          <motion.div
            initial={{ scaleX: 0.5 }}
            animate={{ scaleX: hasImpacted ? leftShare / 100 : 0.5 }}
            transition={{ duration: 0.42, ease: UNSLOP_EASE }}
            className="absolute inset-0 origin-left bg-lime-400"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-mono font-medium text-lime-300 tabular-nums">
            {hasImpacted ? `${formatTenths(round.leftPoints)} pts` : "Charging"}
          </span>

          <Badge
            variant="outline"
            className={cn(
              "px-3 py-1 font-mono text-xs font-medium",
              !hasImpacted && "border-border bg-secondary text-muted-foreground",
              hasImpacted &&
                leftAttacked &&
                "border-lime-400/50 bg-lime-400/15 text-lime-300",
              hasImpacted &&
                rightAttacked &&
                "border-orange-400/50 bg-orange-400/15 text-orange-300",
              hasImpacted &&
                isDraw &&
                "border-amber-300/50 bg-amber-300/15 text-amber-200",
            )}
          >
            {!hasImpacted
              ? "Clashing"
              : isDraw
                ? "Round tied"
                : leftAttacked
                  ? `@${left.login} wins ${move.code} (+${formatTenths(round.margin)})`
                  : `@${right.login} wins ${move.code} (+${formatTenths(round.margin)})`}
          </Badge>

          <span className="font-mono font-medium text-orange-300 tabular-nums">
            {hasImpacted ? `${formatTenths(round.rightPoints)} pts` : "Charging"}
          </span>
        </div>
      </div>
    </motion.section>
  );
}

function CombatImpactOverlay({
  winner,
  variant,
  callout,
  isImpacting,
}: {
  winner: RoundResult["winner"];
  variant: "hack" | "slash" | "smack" | "crit" | "ko" | "clash";
  callout: string;
  isImpacting: boolean;
}) {
  const accentColor =
    winner === "left"
      ? "#bef264"
      : winner === "right"
        ? "#fdba74"
        : "#fde047";

  const targetPositionClass =
    winner === "left"
      ? "left-[54%] right-0"
      : winner === "right"
        ? "left-0 right-[54%]"
        : "left-[24%] right-[24%]";

  return (
    <div
      className={cn(
        "pointer-events-none absolute inset-y-0 z-30 flex items-center justify-center",
        targetPositionClass,
      )}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 180 140"
        className="absolute inset-0 size-full overflow-visible"
      >
        {(variant === "slash" || variant === "hack" || variant === "ko") && (
          <>
            <motion.path
              d={
                variant === "hack"
                  ? "M 22 18 L 96 58 L 76 74 L 158 122"
                  : "M 18 118 Q 90 66 164 18"
              }
              fill="none"
              stroke={accentColor}
              strokeWidth="6"
              strokeLinecap="round"
              initial={{ pathLength: 0, opacity: 1 }}
              animate={{ pathLength: 1, opacity: isImpacting ? 1 : 0.25 }}
              transition={{ duration: 0.22, ease: UNSLOP_EASE }}
            />
            <motion.path
              d="M 30 34 Q 96 76 154 114"
              fill="none"
              stroke="#ffffff"
              strokeWidth="2.5"
              strokeLinecap="round"
              initial={{ pathLength: 0, opacity: 0.95 }}
              animate={{ pathLength: 1, opacity: isImpacting ? 0.9 : 0 }}
              transition={{ duration: 0.26, delay: 0.04, ease: UNSLOP_EASE }}
            />
          </>
        )}

        {(variant === "smack" || variant === "crit" || variant === "clash" || variant === "ko") && (
          <motion.polygon
            points="90,10 105,46 144,30 124,64 166,76 124,88 146,122 104,104 90,134 76,104 34,122 56,88 14,76 56,64 36,30 75,46"
            fill={accentColor}
            fillOpacity="0.22"
            stroke={accentColor}
            strokeWidth="3"
            initial={{ scale: 0.35, opacity: 1, rotate: -12 }}
            animate={{
              scale: isImpacting ? 1.05 : 0.95,
              opacity: isImpacting ? 0.95 : 0.2,
              rotate: 4,
            }}
            style={{ transformOrigin: "90px 70px" }}
            transition={{ duration: 0.28, ease: UNSLOP_EASE }}
          />
        )}
      </svg>

      <motion.div
        initial={{ scale: 0.5, rotate: -10, opacity: 0 }}
        animate={{
          scale: isImpacting ? 1.06 : 0.95,
          rotate: winner === "right" ? 6 : -6,
          opacity: isImpacting ? 1 : 0.85,
        }}
        transition={{ duration: 0.28, ease: UNSLOP_EASE }}
        style={{ color: accentColor }}
        className="font-arcade combat-stamp relative z-10 text-center text-sm tracking-wide uppercase sm:text-lg"
      >
        {callout}
      </motion.div>
    </div>
  );
}
