"use client";

import { useEffect, useState, type ReactNode } from "react";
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
import { formatTenths } from "@/lib/scoring";
import type {
  BattleSuccessResponse,
  RoundKey,
  RoundResult,
  ScoredFighter,
} from "@/lib/types";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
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

const ROUND_MOVES: Record<RoundKey, CombatMoveConfig> = {
  contributions: {
    code: "R1",
    normalWord: "HACK!",
    heavyWord: "OVERLOAD HACK!",
    sfx: "slash",
    variant: "hack",
    subtitle: "1-year contribution activity",
    icon: <Activity className="size-4 text-lime-400" aria-hidden="true" />,
  },
  consistency: {
    code: "R2",
    normalWord: "SLASH!",
    heavyWord: "BLAZE SLASH!",
    sfx: "slash",
    variant: "slash",
    subtitle: "Longest streak & active days",
    icon: <Flame className="size-4 text-amber-300" aria-hidden="true" />,
  },
  collaboration: {
    code: "R3",
    normalWord: "SMACK!",
    heavyWord: "MERGE SMACK!",
    sfx: "smack",
    variant: "smack",
    subtitle: "All-time PRs, issues & 90d reviews",
    icon: <GitPullRequest className="size-4 text-violet-400" aria-hidden="true" />,
  },
  reach: {
    code: "R4",
    normalWord: "STAR CRIT!",
    heavyWord: "HYPER CRIT!",
    sfx: "slash",
    variant: "crit",
    subtitle: "Owned stars, repos & followers",
    icon: <Star className="size-4 text-amber-300" aria-hidden="true" />,
  },
  tenure: {
    code: "R5",
    normalWord: "OG SMACK!",
    heavyWord: "VETERAN K.O.!",
    sfx: "smack",
    variant: "ko",
    subtitle: "GitHub account age & OG tenure",
    icon: <Clock className="size-4 text-emerald-300" aria-hidden="true" />,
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
        primary: `${m.stars.toLocaleString("en-US")} ★`,
        caption: "stars earned",
        sub: `${m.publicRepos} repos · ${m.followers.toLocaleString("en-US")} followers`,
      };
    case "tenure":
      return {
        primary: t?.accountAge.label ?? `${Math.floor(m.accountAgeDays / 365)}y`,
        caption: `Joined ${t?.accountAge.joinedYear ?? ""}`.trim(),
        sub: `${m.accountAgeDays.toLocaleString("en-US")} days OG`,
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

export function BattleShowdown({
  data,
  sfxEnabled,
  onToggleSfx,
  onComplete,
}: BattleShowdownProps) {
  const { left, right } = data.fighters;
  const totalSteps = data.rounds.length;

  const [step, setStep] = useState(0);
  const [autoPlay, setAutoPlay] = useState(true);
  const [impactedRounds, setImpactedRounds] = useState(0);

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

  function jumpToStep(targetStep: number, pauseAutoPlay: boolean) {
    if (pauseAutoPlay) {
      setAutoPlay(false);
    }
    setImpactedRounds(Math.max(0, targetStep - 1));
    setStep(targetStep);
  }

  return (
    <div className="mx-auto flex min-h-[85svh] w-full max-w-4xl flex-col justify-center space-y-4 px-4 py-6 sm:px-6">
      {/* Top Arcade Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Swords className="size-4 text-lime-400" aria-hidden="true" />
          <span className="font-arcade text-[11px] tracking-wider text-foreground sm:text-xs">
            ALLEGEDLY // COMBAT RING
          </span>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onToggleSfx}
            aria-label={sfxEnabled ? "Mute arcade sound effects" : "Enable arcade sound effects"}
            className="cursor-pointer font-mono text-xs"
          >
            {sfxEnabled ? (
              <>
                <Volume2 className="size-3.5 text-lime-400" aria-hidden="true" />
                SFX On
              </>
            ) : (
              <>
                <VolumeX className="size-3.5 text-muted-foreground" aria-hidden="true" />
                SFX Off
              </>
            )}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onComplete(false)}
            className="cursor-pointer border-amber-300/40 font-mono text-xs text-amber-200 hover:border-amber-300/70 hover:bg-amber-300/10"
          >
            <FastForward className="size-3.5" aria-hidden="true" />
            Skip to full board
          </Button>
        </div>
      </div>

      {/* Classic Arcade Health-Bar HUD */}
      <div className="rounded-xl border border-border/90 bg-card/95 p-3 shadow-[0_12px_40px_-14px_rgba(0,0,0,0.85)] sm:p-4">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-4">
          {/* P1 Health + Score */}
          <div className="min-w-0 space-y-1.5">
            <div className="flex items-baseline justify-between gap-2">
              <span className="truncate font-mono text-xs font-bold text-lime-300">
                @{left.login}
              </span>
              <span className="font-mono text-sm font-bold text-lime-400 tabular-nums sm:text-base">
                {formatTenths(runningLeftTenths)}
                <span className="text-[10px] font-normal text-muted-foreground"> pts</span>
              </span>
            </div>
            <div
              className="relative h-4 w-full overflow-hidden rounded-sm border border-lime-400/40 bg-zinc-950"
              aria-label={`${left.login} health ${leftHp}%`}
            >
              {/* Delayed crimson damage trail */}
              <div
                style={{ width: `${leftHp}%` }}
                className="absolute inset-y-0 right-0 bg-rose-500/80 transition-all duration-700 ease-out"
              />
              {/* Main neon HP bar */}
              <div
                style={{ width: `${leftHp}%` }}
                className="absolute inset-y-0 right-0 bg-gradient-to-l from-lime-400 to-emerald-400 shadow-[0_0_12px_rgba(163,230,53,0.75)] transition-all duration-200 ease-out"
              />
              <div className="meter-ticks pointer-events-none absolute inset-0" />
            </div>
            <div className="flex justify-between font-mono text-[10px] text-muted-foreground">
              <span>P1 // LIME</span>
              <span>HP {leftHp}%</span>
            </div>
          </div>

          {/* Center Round Pips */}
          <div className="flex flex-col items-center gap-1.5">
            <span className="font-arcade text-[9px] tracking-widest text-amber-300">
              {step === 0 ? "READY" : `R${step}/0${totalSteps}`}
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
                      "cursor-pointer rounded px-1.5 py-0.5 font-mono text-[10px] transition-all",
                      isCurrent &&
                        "bg-lime-400 font-bold text-zinc-950 shadow-[0_0_12px_rgba(163,230,53,0.65)]",
                      isDone && "bg-secondary text-foreground",
                      !isCurrent &&
                        !isDone &&
                        "bg-background/70 text-muted-foreground hover:text-foreground",
                    )}
                  >
                    R{roundStep}
                  </button>
                );
              })}
            </div>
          </div>

          {/* P2 Health + Score */}
          <div className="min-w-0 space-y-1.5">
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-mono text-sm font-bold text-violet-400 tabular-nums sm:text-base">
                {formatTenths(runningRightTenths)}
                <span className="text-[10px] font-normal text-muted-foreground"> pts</span>
              </span>
              <span className="truncate font-mono text-xs font-bold text-violet-300">
                @{right.login}
              </span>
            </div>
            <div
              className="relative h-4 w-full overflow-hidden rounded-sm border border-violet-400/40 bg-zinc-950"
              aria-label={`${right.login} health ${rightHp}%`}
            >
              {/* Delayed crimson damage trail */}
              <div
                style={{ width: `${rightHp}%` }}
                className="absolute inset-y-0 left-0 bg-rose-500/80 transition-all duration-700 ease-out"
              />
              {/* Main neon HP bar */}
              <div
                style={{ width: `${rightHp}%` }}
                className="absolute inset-y-0 left-0 bg-gradient-to-r from-violet-400 to-fuchsia-400 shadow-[0_0_12px_rgba(167,139,250,0.75)] transition-all duration-200 ease-out"
              />
              <div className="meter-ticks pointer-events-none absolute inset-0" />
            </div>
            <div className="flex justify-between font-mono text-[10px] text-muted-foreground">
              <span>HP {rightHp}%</span>
              <span>P2 // VIOLET</span>
            </div>
          </div>
        </div>
      </div>

      {/* Main 2D Combat Stage */}
      <AnimatePresence mode="wait">
        {step === 0 || !activeRound ? (
          <motion.div
            key="intro"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.28 }}
          >
            <Card className="cyber-corners relative overflow-hidden border border-border bg-card/95 shadow-[0_24px_70px_-20px_rgba(0,0,0,0.9)]">
              <div
                className="arena-floor-grid pointer-events-none absolute inset-x-0 bottom-0 h-28"
                aria-hidden="true"
              />
              <div className="relative z-10 space-y-6 px-4 py-8 sm:px-6 sm:py-10">
                <p className="font-arcade neon-title-pulse text-center text-xs tracking-widest uppercase sm:text-sm">
                  Challengers Enter The Ring
                </p>

                <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 sm:gap-6">
                  <motion.div
                    initial={{ opacity: 0, x: -36 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ type: "spring", stiffness: 260, damping: 20 }}
                    className="arcade-card-lime flex flex-col items-center gap-2 rounded-xl border border-lime-400/45 bg-lime-400/[0.08] p-4 text-center backdrop-blur-sm"
                  >
                    <Avatar className="size-16 ring-2 ring-lime-400 shadow-[0_0_24px_rgba(163,230,53,0.6)] sm:size-20">
                      <AvatarImage src={left.avatarUrl} alt={`${left.login} avatar`} />
                      <AvatarFallback className="font-mono text-sm">
                        {initialsForFighter(left)}
                      </AvatarFallback>
                    </Avatar>
                    <span className="font-mono text-[10px] font-bold text-lime-300 uppercase">
                      P1 // Lime
                    </span>
                    <p className="max-w-full truncate text-sm font-bold text-foreground sm:text-base">
                      {left.name || `@${left.login}`}
                    </p>
                    <p className="max-w-full truncate font-mono text-xs text-lime-300">
                      @{left.login}
                    </p>
                  </motion.div>

                  <div className="vs-badge-pulse font-arcade flex size-12 items-center justify-center rounded-full border-2 border-background text-xs font-bold text-zinc-950 sm:size-14 sm:text-sm">
                    VS
                  </div>

                  <motion.div
                    initial={{ opacity: 0, x: 36 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ type: "spring", stiffness: 260, damping: 20 }}
                    className="arcade-card-violet flex flex-col items-center gap-2 rounded-xl border border-violet-400/45 bg-violet-400/[0.08] p-4 text-center backdrop-blur-sm"
                  >
                    <Avatar className="size-16 ring-2 ring-violet-400 shadow-[0_0_24px_rgba(167,139,250,0.6)] sm:size-20">
                      <AvatarImage src={right.avatarUrl} alt={`${right.login} avatar`} />
                      <AvatarFallback className="font-mono text-sm">
                        {initialsForFighter(right)}
                      </AvatarFallback>
                    </Avatar>
                    <span className="font-mono text-[10px] font-bold text-violet-300 uppercase">
                      P2 // Violet
                    </span>
                    <p className="max-w-full truncate text-sm font-bold text-foreground sm:text-base">
                      {right.name || `@${right.login}`}
                    </p>
                    <p className="max-w-full truncate font-mono text-xs text-violet-300">
                      @{right.login}
                    </p>
                  </motion.div>
                </div>

                <p className="font-arcade loading-shift text-center text-[11px] tracking-widest uppercase">
                  Ready... Fight!
                </p>
              </div>
            </Card>
          </motion.div>
        ) : (
          <CombatRoundStage
            key={activeRound.key}
            round={activeRound}
            roundIndex={step}
            totalRounds={totalSteps}
            left={left}
            right={right}
            sfxEnabled={sfxEnabled}
            onImpact={() => setImpactedRounds((prev) => Math.max(prev, step))}
          />
        )}
      </AnimatePresence>

      {/* Combat Controls Footer */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={step === 0}
          onClick={() => jumpToStep(Math.max(0, step - 1), true)}
          className="cursor-pointer font-mono text-xs"
        >
          <ChevronLeft className="size-4" aria-hidden="true" />
          Prev
        </Button>

        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => setAutoPlay((prev) => !prev)}
          className="cursor-pointer font-mono text-xs"
        >
          {autoPlay ? (
            <>
              <Pause className="size-3.5" aria-hidden="true" />
              Pause auto-play
            </>
          ) : (
            <>
              <Play className="size-3.5" aria-hidden="true" />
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
          className="cursor-pointer bg-lime-400 font-mono text-xs font-bold text-zinc-950 shadow-[0_0_18px_-4px_rgba(163,230,53,0.65)] hover:bg-lime-300"
        >
          {step === totalSteps ? "Final Verdict" : "Next round"}
          <ChevronRight className="size-4" aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}

function CombatRoundStage({
  round,
  roundIndex,
  totalRounds,
  left,
  right,
  sfxEnabled,
  onImpact,
}: {
  round: RoundResult;
  roundIndex: number;
  totalRounds: number;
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
      ? "CLASH!"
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
  const rightShare = 100 - leftShare;

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={
        isImpacting
          ? {
              opacity: 1,
              y: [0, 4, -4, 2, 0],
              x: [0, -7, 7, -4, 3, 0],
            }
          : { opacity: 1, y: 0, x: 0 }
      }
      exit={{ opacity: 0, y: -12 }}
      transition={{ duration: isImpacting ? 0.34 : 0.25 }}
    >
      <Card
        className={cn(
          "cyber-corners relative overflow-hidden border bg-card/95 shadow-[0_24px_70px_-20px_rgba(0,0,0,0.9)]",
          hasImpacted && leftAttacked && "arcade-card-lime border-lime-400/55",
          hasImpacted && rightAttacked && "arcade-card-violet border-violet-400/55",
          (!hasImpacted || isDraw) && "border-border",
        )}
      >
        <div
          className="arena-floor-grid pointer-events-none absolute inset-x-0 bottom-0 h-32"
          aria-hidden="true"
        />

        {/* Top Round Banner */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-b border-border/70 bg-background/50 px-4 py-3 sm:px-5">
          <div className="flex items-center gap-2.5">
            <span className="font-arcade rounded border border-lime-400/40 bg-lime-400/10 px-2 py-1 text-[10px] text-lime-300">
              ROUND 0{roundIndex} / 0{totalRounds}
            </span>
            {move.icon}
            <h2 className="text-base font-bold tracking-wide text-foreground sm:text-lg">
              {round.label}
            </h2>
          </div>
          <span className="font-mono text-xs text-muted-foreground">
            {move.subtitle}
          </span>
        </div>

        {/* Combat Ring Fighter Duel */}
        <div className="relative z-10 space-y-5 px-4 py-6 sm:px-6">
          <div className="relative grid grid-cols-2 items-stretch gap-3 sm:gap-6">
            {/* LEFT FIGHTER */}
            <motion.div
              animate={
                isImpacting && leftAttacked
                  ? { x: [0, 34, 0], scale: [1, 1.07, 1], rotate: [0, 3, 0] }
                  : isImpacting && rightAttacked
                    ? { x: [0, -16, 5, 0], rotate: [0, -5, 2, 0] }
                    : isImpacting && isDraw
                      ? { x: [0, 18, 0] }
                      : { x: 0, scale: 1, rotate: 0 }
              }
              transition={{ duration: 0.36, ease: "easeOut" }}
              className={cn(
                "relative flex flex-col justify-between gap-3 rounded-xl border border-lime-400/35 bg-gradient-to-b from-lime-400/[0.09] to-background/80 p-3.5 sm:p-4",
                hasImpacted &&
                  leftAttacked &&
                  "arcade-shimmer border-lime-400/80 shadow-[0_0_24px_-4px_rgba(163,230,53,0.5)]",
              )}
            >
              {/* Defender Hit-Flash when Left takes a hit */}
              {isImpacting && rightAttacked && (
                <div
                  className="hit-flash-overlay pointer-events-none absolute inset-0 rounded-xl bg-rose-500/40 ring-2 ring-rose-300"
                  aria-hidden="true"
                />
              )}

              {/* Floating Combat Popups */}
              {hasImpacted && leftAttacked && (
                <motion.span
                  initial={{ opacity: 0, y: 10, scale: 0.8 }}
                  animate={{ opacity: [0, 1, 1], y: [10, -12, -16], scale: [0.8, 1.1, 1] }}
                  transition={{ duration: 0.55 }}
                  className="font-arcade pointer-events-none absolute -top-3 right-3 z-20 rounded bg-lime-400 px-2 py-0.5 text-[9px] text-zinc-950 shadow-[0_0_12px_#a3e635]"
                >
                  +{formatTenths(round.leftPoints)} PTS!
                </motion.span>
              )}
              {hasImpacted && rightAttacked && (
                <motion.span
                  initial={{ opacity: 0, y: 8, scale: 0.85 }}
                  animate={{ opacity: [0, 1, 1], y: [8, -12, -16], scale: [0.85, 1.05, 1] }}
                  transition={{ duration: 0.55 }}
                  className="font-arcade pointer-events-none absolute -top-3 left-3 z-20 rounded bg-rose-500 px-2 py-0.5 text-[9px] text-white shadow-[0_0_12px_#f43f5e]"
                >
                  -{damage} HP!
                </motion.span>
              )}

              <div className="flex items-center gap-2.5">
                <Avatar className="size-10 shrink-0 ring-2 ring-lime-400/80 sm:size-12">
                  <AvatarImage src={left.avatarUrl} alt={`${left.login} avatar`} />
                  <AvatarFallback className="font-mono text-xs">
                    {initialsForFighter(left)}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <p className="truncate font-mono text-xs font-bold text-lime-300">
                    @{left.login}
                  </p>
                  <p className="truncate text-[11px] text-muted-foreground">
                    {leftHero.caption}
                  </p>
                </div>
              </div>

              <div className="space-y-1">
                <p className="font-mono text-2xl font-bold tracking-tight text-foreground tabular-nums sm:text-4xl">
                  {leftHero.primary}
                </p>
                <p className="font-mono text-[11px] text-muted-foreground">
                  {leftHero.sub}
                </p>
              </div>
            </motion.div>

            {/* RIGHT FIGHTER */}
            <motion.div
              animate={
                isImpacting && rightAttacked
                  ? { x: [0, -34, 0], scale: [1, 1.07, 1], rotate: [0, -3, 0] }
                  : isImpacting && leftAttacked
                    ? { x: [0, 16, -5, 0], rotate: [0, 5, -2, 0] }
                    : isImpacting && isDraw
                      ? { x: [0, -18, 0] }
                      : { x: 0, scale: 1, rotate: 0 }
              }
              transition={{ duration: 0.36, ease: "easeOut" }}
              className={cn(
                "relative flex flex-col justify-between gap-3 rounded-xl border border-violet-400/35 bg-gradient-to-b from-violet-400/[0.09] to-background/80 p-3.5 sm:p-4",
                hasImpacted &&
                  rightAttacked &&
                  "arcade-shimmer border-violet-400/80 shadow-[0_0_24px_-4px_rgba(167,139,250,0.5)]",
              )}
            >
              {/* Defender Hit-Flash when Right takes a hit */}
              {isImpacting && leftAttacked && (
                <div
                  className="hit-flash-overlay pointer-events-none absolute inset-0 rounded-xl bg-rose-500/40 ring-2 ring-rose-300"
                  aria-hidden="true"
                />
              )}

              {/* Floating Combat Popups */}
              {hasImpacted && rightAttacked && (
                <motion.span
                  initial={{ opacity: 0, y: 10, scale: 0.8 }}
                  animate={{ opacity: [0, 1, 1], y: [10, -12, -16], scale: [0.8, 1.1, 1] }}
                  transition={{ duration: 0.55 }}
                  className="font-arcade pointer-events-none absolute -top-3 left-3 z-20 rounded bg-violet-400 px-2 py-0.5 text-[9px] text-zinc-950 shadow-[0_0_12px_#a78bfa]"
                >
                  +{formatTenths(round.rightPoints)} PTS!
                </motion.span>
              )}
              {hasImpacted && leftAttacked && (
                <motion.span
                  initial={{ opacity: 0, y: 8, scale: 0.85 }}
                  animate={{ opacity: [0, 1, 1], y: [8, -12, -16], scale: [0.85, 1.05, 1] }}
                  transition={{ duration: 0.55 }}
                  className="font-arcade pointer-events-none absolute -top-3 right-3 z-20 rounded bg-rose-500 px-2 py-0.5 text-[9px] text-white shadow-[0_0_12px_#f43f5e]"
                >
                  -{damage} HP!
                </motion.span>
              )}

              <div className="flex items-center justify-end gap-2.5 text-right">
                <div className="min-w-0">
                  <p className="truncate font-mono text-xs font-bold text-violet-300">
                    @{right.login}
                  </p>
                  <p className="truncate text-[11px] text-muted-foreground">
                    {rightHero.caption}
                  </p>
                </div>
                <Avatar className="size-10 shrink-0 ring-2 ring-violet-400/80 sm:size-12">
                  <AvatarImage src={right.avatarUrl} alt={`${right.login} avatar`} />
                  <AvatarFallback className="font-mono text-xs">
                    {initialsForFighter(right)}
                  </AvatarFallback>
                </Avatar>
              </div>

              <div className="space-y-1 text-right">
                <p className="font-mono text-2xl font-bold tracking-tight text-foreground tabular-nums sm:text-4xl">
                  {rightHero.primary}
                </p>
                <p className="font-mono text-[11px] text-muted-foreground">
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

          {/* Animated Tug-of-War Energy Beam Clash */}
          <div className="space-y-2.5">
            <div className="relative flex h-4 w-full overflow-hidden rounded-full border border-border bg-zinc-950">
              <motion.div
                initial={{ width: "50%" }}
                animate={{ width: hasImpacted ? `${leftShare}%` : "50%" }}
                transition={{ duration: 0.45, ease: "easeOut" }}
                className="h-full bg-gradient-to-r from-lime-500 to-lime-300 shadow-[0_0_16px_rgba(163,230,53,0.85)]"
              />
              <motion.div
                initial={{ width: "50%" }}
                animate={{ width: hasImpacted ? `${rightShare}%` : "50%" }}
                transition={{ duration: 0.45, ease: "easeOut" }}
                className="h-full bg-gradient-to-l from-violet-500 to-violet-300 shadow-[0_0_16px_rgba(167,139,250,0.85)]"
              />
              <div
                className="meter-ticks pointer-events-none absolute inset-0"
                aria-hidden="true"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-mono font-semibold text-lime-300 tabular-nums">
                {hasImpacted ? `${formatTenths(round.leftPoints)} pts` : "Charging..."}
              </span>

              <Badge
                variant="outline"
                className={cn(
                  "font-arcade px-3 py-1 text-[9px] sm:text-[10px]",
                  !hasImpacted && "border-border bg-secondary text-muted-foreground",
                  hasImpacted &&
                    leftAttacked &&
                    "border-lime-400/65 bg-lime-400/15 text-lime-300",
                  hasImpacted &&
                    rightAttacked &&
                    "border-violet-400/65 bg-violet-400/15 text-violet-300",
                  hasImpacted &&
                    isDraw &&
                    "border-amber-300/60 bg-amber-300/15 text-amber-200",
                )}
              >
                {!hasImpacted
                  ? "CLASHING..."
                  : isDraw
                    ? "ROUND TIED"
                    : leftAttacked
                      ? `@${left.login} WINS ${move.code} (+${formatTenths(round.margin)})`
                      : `@${right.login} WINS ${move.code} (+${formatTenths(round.margin)})`}
              </Badge>

              <span className="font-mono font-semibold text-violet-300 tabular-nums">
                {hasImpacted ? `${formatTenths(round.rightPoints)} pts` : "Charging..."}
              </span>
            </div>
          </div>
        </div>
      </Card>
    </motion.div>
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
        ? "#c4b5fd"
        : "#fde047";

  // Position overlay over the defender side (right side if left won, left side if right won, center on draw)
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
      {/* Animated SVG Slash / Starburst Graphic */}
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
              transition={{ duration: 0.22, ease: "easeOut" }}
            />
            <motion.path
              d="M 30 34 Q 96 76 154 114"
              fill="none"
              stroke="#ffffff"
              strokeWidth="2.5"
              strokeLinecap="round"
              initial={{ pathLength: 0, opacity: 0.95 }}
              animate={{ pathLength: 1, opacity: isImpacting ? 0.9 : 0 }}
              transition={{ duration: 0.26, delay: 0.04 }}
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
            initial={{ scale: 0.3, opacity: 1, rotate: -14 }}
            animate={{
              scale: isImpacting ? 1.1 : 0.95,
              opacity: isImpacting ? 0.95 : 0.2,
              rotate: 4,
            }}
            style={{ transformOrigin: "90px 70px" }}
            transition={{ duration: 0.28, ease: "easeOut" }}
          />
        )}
      </svg>

      {/* Bold Comic Impact Callout Stamp */}
      <motion.div
        initial={{ scale: 0.35, rotate: -14, opacity: 0 }}
        animate={{
          scale: isImpacting ? [0.4, 1.25, 1.05] : 0.95,
          rotate: winner === "right" ? 7 : -7,
          opacity: isImpacting ? 1 : 0.85,
        }}
        transition={{ duration: 0.3, ease: "easeOut" }}
        style={{ color: accentColor }}
        className="font-arcade combat-stamp relative z-10 text-center text-sm tracking-wider uppercase sm:text-lg"
      >
        {callout}
      </motion.div>
    </div>
  );
}
