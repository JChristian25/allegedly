"use client";

import { useState, useSyncExternalStore, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, useReducedMotion } from "motion/react";
import {
  Activity,
  ArrowLeftRight,
  Clock,
  Flame,
  GitPullRequest,
  History,
  Star,
  Swords,
  Trash2,
} from "lucide-react";
import { validateBattleInputs } from "@/lib/handles";
import {
  clearRecentBattles,
  getRecentBattlesSnapshot,
  getServerRecentBattlesSnapshot,
  subscribeRecentBattles,
} from "@/lib/history";
import { BATTLE_MODE_CONFIGS, formatTenths } from "@/lib/scoring";
import type { BattleMode } from "@/lib/types";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

interface BattleFormProps {
  initialLeft?: string;
  initialRight?: string;
  initialMode?: BattleMode;
}

const MODE_ORDER: BattleMode[] = ["standard", "grind", "oss"];

const QUICK_MATCHUPS = [
  { left: "torvalds", right: "gaearon", label: "torvalds vs gaearon" },
  { left: "sindresorhus", right: "tj", label: "sindresorhus vs tj" },
  { left: "octocat", right: "torvalds", label: "octocat vs torvalds" },
];

const UNSLOP_EASE = [0.22, 1, 0.36, 1] as const;

export function BattleForm({
  initialLeft = "",
  initialRight = "",
  initialMode = "standard",
}: BattleFormProps) {
  const router = useRouter();
  const prefersReducedMotion = useReducedMotion() === true;
  const [leftValue, setLeftValue] = useState(initialLeft);
  const [rightValue, setRightValue] = useState(initialRight);
  const [mode, setMode] = useState<BattleMode>(initialMode);
  const [leftError, setLeftError] = useState<string | undefined>();
  const [rightError, setRightError] = useState<string | undefined>();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const recentBattles = useSyncExternalStore(
    subscribeRecentBattles,
    getRecentBattlesSnapshot,
    getServerRecentBattlesSnapshot,
  );

  const activeModeConfig = BATTLE_MODE_CONFIGS[mode];

  function handleSwapCorners() {
    setLeftValue(rightValue);
    setRightValue(leftValue);
    setLeftError(rightError);
    setRightError(leftError);
  }

  function handlePickPreset(leftHandle: string, rightHandle: string) {
    setLeftValue(leftHandle);
    setRightValue(rightHandle);
    setLeftError(undefined);
    setRightError(undefined);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const validation = validateBattleInputs(leftValue, rightValue);
    if (!validation.ok) {
      setLeftError(validation.leftError);
      setRightError(validation.rightError);
      return;
    }

    setLeftError(undefined);
    setRightError(undefined);
    setIsSubmitting(true);

    const params = new URLSearchParams({
      left: validation.left,
      right: validation.right,
    });
    if (mode !== "standard") {
      params.set("mode", mode);
    }
    router.push(`/battle?${params.toString()}`);
  }

  return (
    <div className="mx-auto flex min-h-svh w-full max-w-3xl flex-col justify-center px-4 py-10 sm:px-6">
      <header className="mb-8 space-y-3 text-center">
        <h1 className="font-arcade text-3xl leading-tight tracking-[-0.02em] text-foreground sm:text-5xl">
          ALLEGEDLY
        </h1>

        <p className="text-base font-normal text-muted-foreground sm:text-lg">
          Drop two handles, show the receipts
        </p>
      </header>

      <motion.div
        initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: prefersReducedMotion ? 0 : 0.35, ease: UNSLOP_EASE }}
      >
        <Card className="relative gap-0 rounded-2xl border border-border bg-card py-0 ring-0">
          <CardHeader className="border-b border-border p-5 sm:px-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <CardTitle className="flex items-center gap-2 text-base font-medium text-foreground sm:text-lg">
                <Swords
                  className="size-4 text-muted-foreground"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                Player select
              </CardTitle>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleSwapCorners}
                aria-label="Swap left and right fighters"
                className="cursor-pointer rounded-lg font-mono text-xs font-medium text-foreground transition-colors duration-150 hover:bg-secondary active:scale-[0.98]"
              >
                <ArrowLeftRight
                  className="size-4 text-muted-foreground"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                Swap corners
              </Button>
            </div>
            <CardDescription className="text-sm font-normal text-muted-foreground">
              Enter a GitHub handle,{" "}
              <span className="font-mono text-foreground">@handle</span>, or{" "}
              <span className="font-mono text-foreground">
                github.com/&lt;handle&gt;
              </span>{" "}
              URL for each side
            </CardDescription>
          </CardHeader>

          <CardContent className="p-5 sm:p-6">
            <form onSubmit={handleSubmit} noValidate className="space-y-6">
              <div className="relative grid gap-6 sm:grid-cols-2 sm:gap-0 sm:divide-x sm:divide-border">
                {/* P1 Lime Corner */}
                <div className="space-y-2 sm:pr-8">
                  <div className="flex items-center justify-between gap-2">
                    <Label
                      htmlFor="left-fighter"
                      className="text-sm font-medium text-foreground"
                    >
                      Left fighter
                    </Label>
                    <span className="inline-flex items-center gap-2 font-mono text-xs font-medium text-lime-300">
                      <span
                        className="size-2 rounded-full bg-lime-400"
                        aria-hidden="true"
                      />
                      P1 · Lime
                    </span>
                  </div>
                  <Input
                    id="left-fighter"
                    name="left"
                    type="text"
                    autoComplete="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    placeholder="octocat"
                    value={leftValue}
                    onChange={(event) => {
                      setLeftValue(event.target.value);
                      if (leftError) setLeftError(undefined);
                      if (rightError && leftError === rightError) {
                        setRightError(undefined);
                      }
                    }}
                    aria-invalid={Boolean(leftError)}
                    aria-describedby={leftError ? "left-fighter-error" : undefined}
                    className={cn(
                      "h-11 rounded-lg border-border bg-[#07080d] font-mono text-sm text-foreground caret-lime-400 placeholder:font-sans placeholder:text-[#9aa2b6] focus-visible:border-lime-400 focus-visible:ring-lime-400/30",
                      leftError &&
                        "border-destructive focus-visible:border-destructive",
                    )}
                  />
                  {leftError ? (
                    <p
                      id="left-fighter-error"
                      role="alert"
                      className="text-xs font-medium text-destructive"
                    >
                      {leftError}
                    </p>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      Example:{" "}
                      <span className="font-mono text-lime-300">@octocat</span>
                    </p>
                  )}
                </div>

                {/* Center VS Marker */}
                <div
                  className="pointer-events-none flex items-center justify-center sm:absolute sm:top-1/2 sm:left-1/2 sm:z-10 sm:-translate-x-1/2 sm:-translate-y-1/2"
                  aria-hidden="true"
                >
                  <div className="flex size-10 items-center justify-center rounded-full border border-border bg-[#07080d] font-mono text-xs font-semibold text-foreground">
                    VS
                  </div>
                </div>

                {/* P2 Orange Corner */}
                <div className="space-y-2 sm:pl-8">
                  <div className="flex items-center justify-between gap-2">
                    <Label
                      htmlFor="right-fighter"
                      className="text-sm font-medium text-foreground"
                    >
                      Right fighter
                    </Label>
                    <span className="inline-flex items-center gap-2 font-mono text-xs font-medium text-orange-300">
                      <span
                        className="size-2 rounded-full bg-orange-400"
                        aria-hidden="true"
                      />
                      P2 · Orange
                    </span>
                  </div>
                  <Input
                    id="right-fighter"
                    name="right"
                    type="text"
                    autoComplete="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    placeholder="torvalds"
                    value={rightValue}
                    onChange={(event) => {
                      setRightValue(event.target.value);
                      if (rightError) setRightError(undefined);
                      if (leftError && leftError === rightError) {
                        setLeftError(undefined);
                      }
                    }}
                    aria-invalid={Boolean(rightError)}
                    aria-describedby={rightError ? "right-fighter-error" : undefined}
                    className={cn(
                      "h-11 rounded-lg border-border bg-[#07080d] font-mono text-sm text-foreground caret-orange-400 placeholder:font-sans placeholder:text-[#9aa2b6] focus-visible:border-orange-400 focus-visible:ring-orange-400/30",
                      rightError &&
                        "border-destructive focus-visible:border-destructive",
                    )}
                  />
                  {rightError ? (
                    <p
                      id="right-fighter-error"
                      role="alert"
                      className="text-xs font-medium text-destructive"
                    >
                      {rightError}
                    </p>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      Example:{" "}
                      <span className="font-mono text-orange-300">@torvalds</span>
                    </p>
                  )}
                </div>
              </div>

              {/* Battle Rule Mode (flat segmented control with inner = outer - padding) */}
              <div className="space-y-3 border-t border-border pt-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium text-foreground">
                    Battle rule mode
                  </span>
                  <span className="font-mono text-xs text-muted-foreground">
                    {activeModeConfig.description}
                  </span>
                </div>
                <div
                  className="grid grid-cols-3 gap-1 rounded-xl bg-[#07080d] p-1"
                  role="radiogroup"
                  aria-label="Battle scoring mode"
                >
                  {MODE_ORDER.map((modeId) => {
                    const cfg = BATTLE_MODE_CONFIGS[modeId];
                    const selected = mode === modeId;
                    return (
                      <button
                        key={modeId}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => setMode(modeId)}
                        className={cn(
                          "cursor-pointer rounded-lg px-3 py-2 text-left transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                          selected
                            ? "bg-secondary text-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] ring-1 ring-border"
                            : "text-muted-foreground hover:bg-secondary/45 hover:text-foreground",
                        )}
                      >
                        <p className="text-xs font-medium">{cfg.label}</p>
                        <p className="mt-1 hidden font-mono text-xs text-muted-foreground tabular-nums sm:block">
                          {cfg.caps.contributions / 10}/
                          {cfg.caps.consistency / 10}/
                          {cfg.caps.collaboration / 10}/{cfg.caps.reach / 10}/
                          {cfg.caps.tenure / 10} pts
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Quick Matchups */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-normal text-muted-foreground">
                  Quick matchups
                </span>
                {QUICK_MATCHUPS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => handlePickPreset(preset.left, preset.right)}
                    className="cursor-pointer rounded-lg border border-border bg-secondary px-3 py-1 font-mono text-xs font-normal text-foreground transition-colors duration-150 hover:bg-secondary/70 active:scale-[0.98]"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-muted-foreground">
                  Guest-only and stateless · Press{" "}
                  <kbd className="rounded border border-border bg-secondary px-2 py-1 font-mono text-xs text-foreground">
                    Enter
                  </kbd>{" "}
                  to start
                </p>
                <Button
                  type="submit"
                  size="lg"
                  disabled={isSubmitting}
                  className="h-11 w-full cursor-pointer rounded-lg bg-[#eef0f5] px-5 text-sm font-medium text-[#0b0d14] shadow-[inset_0_1px_0_rgba(255,255,255,0.4)] transition-[background-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-white active:scale-[0.98] sm:w-auto sm:min-w-44"
                >
                  <Swords className="size-4" strokeWidth={1.5} aria-hidden="true" />
                  {isSubmitting ? "Loading" : "Start battle"}
                </Button>
              </div>
            </form>
            <Link href="/wrapped" className="mt-4 inline-block font-mono text-sm text-lime-300 underline underline-offset-4">Play your Allegedly Wrapped ↗</Link>
          </CardContent>
        </Card>
      </motion.div>

      {/* Unified Round Point Caps Strip */}
      <section aria-label="Battle rounds overview" className="mt-6 space-y-3">
        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-border bg-border sm:grid-cols-5">
          <div className="bg-card p-4">
            <div className="flex items-center justify-between text-xs font-medium text-foreground">
              <span className="inline-flex items-center gap-2">
                <Activity
                  className="size-4 text-muted-foreground"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                R1
              </span>
              <span className="font-mono text-foreground tabular-nums">
                {activeModeConfig.caps.contributions / 10} pts
              </span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">Contributions</p>
          </div>

          <div className="bg-card p-4">
            <div className="flex items-center justify-between text-xs font-medium text-foreground">
              <span className="inline-flex items-center gap-2">
                <Flame
                  className="size-4 text-muted-foreground"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                R2
              </span>
              <span className="font-mono text-foreground tabular-nums">
                {activeModeConfig.caps.consistency / 10} pts
              </span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">Streaks</p>
          </div>

          <div className="bg-card p-4">
            <div className="flex items-center justify-between text-xs font-medium text-foreground">
              <span className="inline-flex items-center gap-2">
                <GitPullRequest
                  className="size-4 text-muted-foreground"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                R3
              </span>
              <span className="font-mono text-foreground tabular-nums">
                {activeModeConfig.caps.collaboration / 10} pts
              </span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">Collaboration</p>
          </div>

          <div className="bg-card p-4">
            <div className="flex items-center justify-between text-xs font-medium text-foreground">
              <span className="inline-flex items-center gap-2">
                <Star
                  className="size-4 text-muted-foreground"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                R4
              </span>
              <span className="font-mono text-foreground tabular-nums">
                {activeModeConfig.caps.reach / 10} pts
              </span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">Project reach</p>
          </div>

          <div className="col-span-2 bg-card p-4 sm:col-span-1">
            <div className="flex items-center justify-between text-xs font-medium text-foreground">
              <span className="inline-flex items-center gap-2">
                <Clock
                  className="size-4 text-muted-foreground"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                R5
              </span>
              <span className="font-mono text-foreground tabular-nums">
                {activeModeConfig.caps.tenure / 10} pts
              </span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">Account age</p>
          </div>
        </div>

        <p className="text-center font-mono text-xs text-muted-foreground">
          Includes 1-year contribution heatmaps, Fighter Archetypes, 5-axis Radar, and Languages
        </p>
      </section>

      {/* Recent Battles (localStorage) */}
      {recentBattles.length > 0 && (
        <section
          aria-label="Recent battles"
          className="mt-6 rounded-2xl border border-border bg-card"
        >
          <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
            <h2 className="flex items-center gap-2 text-sm font-medium text-foreground">
              <History
                className="size-4 text-muted-foreground"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              Recent battles
            </h2>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={clearRecentBattles}
              className="cursor-pointer rounded-lg font-mono text-xs text-muted-foreground transition-colors duration-150 hover:text-destructive"
            >
              <Trash2 className="size-4" strokeWidth={1.5} aria-hidden="true" />
              Clear history
            </Button>
          </div>

          <div className="divide-y divide-border">
            {recentBattles.map((item) => {
              const params = new URLSearchParams({
                left: item.leftLogin,
                right: item.rightLogin,
              });
              if (item.mode !== "standard") {
                params.set("mode", item.mode);
              }
              return (
                <Link
                  key={`${item.leftLogin}-${item.rightLogin}-${item.mode}-${item.savedAt}`}
                  href={`/battle?${params.toString()}`}
                  className="flex items-center justify-between gap-3 px-4 py-3 text-xs transition-colors duration-150 hover:bg-secondary/50"
                >
                  <div className="min-w-0">
                    <p className="truncate font-mono text-sm font-medium text-foreground">
                      <span className="text-lime-300">@{item.leftLogin}</span>{" "}
                      <span className="text-muted-foreground">vs</span>{" "}
                      <span className="text-orange-300">@{item.rightLogin}</span>
                    </p>
                    <p className="mt-1 font-mono text-xs text-muted-foreground">
                      {BATTLE_MODE_CONFIGS[item.mode].shortLabel} ·{" "}
                      {item.winner === "draw"
                        ? "Draw"
                        : item.winner === "left"
                          ? `@${item.leftLogin} won`
                          : `@${item.rightLogin} won`}
                    </p>
                  </div>
                  <span className="shrink-0 font-mono text-sm font-medium text-foreground tabular-nums">
                    {formatTenths(item.leftTotal)} – {formatTenths(item.rightTotal)}
                  </span>
                </Link>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
