"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { motion, useReducedMotion } from "motion/react";
import {
  Activity,
  Clock,
  Code2,
  Flame,
  GitPullRequest,
  Star,
  Swords,
} from "lucide-react";
import { validateBattleInputs } from "@/lib/handles";
import { Badge } from "@/components/ui/badge";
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
}

export function BattleForm({
  initialLeft = "",
  initialRight = "",
}: BattleFormProps) {
  const router = useRouter();
  const prefersReducedMotion = useReducedMotion() === true;
  const [leftValue, setLeftValue] = useState(initialLeft);
  const [rightValue, setRightValue] = useState(initialRight);
  const [leftError, setLeftError] = useState<string | undefined>();
  const [rightError, setRightError] = useState<string | undefined>();
  const [isSubmitting, setIsSubmitting] = useState(false);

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
    router.push(`/battle?${params.toString()}`);
  }

  return (
    <div className="mx-auto flex min-h-svh w-full max-w-3xl flex-col justify-center px-4 py-10 sm:px-6">
      <header className="mb-8 space-y-4 text-center">
        <div className="inline-flex items-center gap-2.5 rounded-full border border-lime-400/25 bg-card/90 px-3.5 py-1.5 font-mono text-[11px] tracking-widest text-muted-foreground uppercase shadow-[0_0_24px_-8px_rgba(163,230,53,0.45)]">
          <span
            className="size-2 rounded-full bg-lime-400 shadow-[0_0_8px_#a3e635]"
            aria-hidden="true"
          />
          Arcade Mode // Public GitHub Battle Score
          <span
            className="size-2 rounded-full bg-violet-400 shadow-[0_0_8px_#a78bfa]"
            aria-hidden="true"
          />
        </div>

        <h1 className="font-arcade neon-title-pulse text-3xl leading-tight tracking-wider text-foreground sm:text-5xl">
          ALLEGEDLY
        </h1>

        <p className="text-base font-medium text-muted-foreground sm:text-lg">
          Drop two handles.{" "}
          <span className="text-foreground">Show the receipts.</span>
        </p>
      </header>

      <motion.div
        initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: prefersReducedMotion ? 0 : 0.35, ease: "easeOut" }}
      >
        <Card className="relative overflow-hidden border border-border/90 bg-card/95 shadow-[0_24px_70px_-20px_rgba(0,0,0,0.85),0_0_40px_-18px_rgba(167,139,250,0.28)]">
          <div
            className="h-1 w-full bg-gradient-to-r from-lime-400 via-emerald-400 to-violet-400"
            aria-hidden="true"
          />

          <CardHeader className="border-b border-border/70 pb-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2.5 text-base font-bold tracking-wide uppercase sm:text-lg">
                <Swords className="size-4 text-lime-400" aria-hidden="true" />
                Player Select
              </CardTitle>
              <span className="font-arcade text-[10px] tracking-wider text-lime-300/90">
                INSERT 2 HANDLES
              </span>
            </div>
            <CardDescription>
              Paste a GitHub handle,{" "}
              <span className="font-mono text-foreground/90">@handle</span>, or{" "}
              <span className="font-mono text-foreground/90">
                https://github.com/&lt;handle&gt;
              </span>{" "}
              URL for each corner.
            </CardDescription>
          </CardHeader>

          <CardContent className="pt-5">
            <form onSubmit={handleSubmit} noValidate className="space-y-6">
              <div className="relative grid gap-5 sm:grid-cols-2 sm:gap-6">
                {/* P1 Lime Corner */}
                <motion.div
                  initial={prefersReducedMotion ? false : { opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{
                    duration: prefersReducedMotion ? 0 : 0.3,
                    delay: prefersReducedMotion ? 0 : 0.06,
                  }}
                  className="arcade-card-lime relative space-y-2.5 rounded-xl border border-lime-400/35 bg-gradient-to-b from-lime-400/[0.08] to-lime-400/[0.02] p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <Label
                      htmlFor="left-fighter"
                      className="text-sm font-semibold text-foreground"
                    >
                      Left fighter
                    </Label>
                    <Badge
                      variant="outline"
                      className="border-lime-400/50 bg-lime-400/15 font-mono text-[10px] font-semibold tracking-wider text-lime-300 uppercase"
                    >
                      P1 // Lime
                    </Badge>
                  </div>
                  <Input
                    id="left-fighter"
                    name="left"
                    type="text"
                    autoComplete="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    placeholder="octocat or github.com URL"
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
                      "h-11 border-lime-400/30 bg-background/85 font-mono text-sm placeholder:font-sans placeholder:text-muted-foreground/70 focus-visible:border-lime-400 focus-visible:ring-lime-400/30",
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
                      Example: <span className="font-mono text-lime-300/90">@octocat</span>
                    </p>
                  )}
                </motion.div>

                {/* Animated VS Clash Emblem */}
                <div
                  className="pointer-events-none flex items-center justify-center sm:absolute sm:top-1/2 sm:left-1/2 sm:z-10 sm:-translate-x-1/2 sm:-translate-y-1/2"
                  aria-hidden="true"
                >
                  <div className="vs-badge-pulse font-arcade flex size-11 items-center justify-center rounded-full border-2 border-background text-[11px] font-bold tracking-tight text-zinc-950">
                    VS
                  </div>
                </div>

                {/* P2 Violet Corner */}
                <motion.div
                  initial={prefersReducedMotion ? false : { opacity: 0, x: 12 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{
                    duration: prefersReducedMotion ? 0 : 0.3,
                    delay: prefersReducedMotion ? 0 : 0.12,
                  }}
                  className="arcade-card-violet relative space-y-2.5 rounded-xl border border-violet-400/35 bg-gradient-to-b from-violet-400/[0.08] to-violet-400/[0.02] p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <Label
                      htmlFor="right-fighter"
                      className="text-sm font-semibold text-foreground"
                    >
                      Right fighter
                    </Label>
                    <Badge
                      variant="outline"
                      className="border-violet-400/50 bg-violet-400/15 font-mono text-[10px] font-semibold tracking-wider text-violet-300 uppercase"
                    >
                      P2 // Violet
                    </Badge>
                  </div>
                  <Input
                    id="right-fighter"
                    name="right"
                    type="text"
                    autoComplete="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    placeholder="torvalds or github.com URL"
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
                      "h-11 border-violet-400/30 bg-background/85 font-mono text-sm placeholder:font-sans placeholder:text-muted-foreground/70 focus-visible:border-violet-400 focus-visible:ring-violet-400/30",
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
                      Example: <span className="font-mono text-violet-300/90">@torvalds</span>
                    </p>
                  )}
                </motion.div>
              </div>

              <div className="flex flex-col gap-3 border-t border-border/60 pt-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-muted-foreground">
                  Guest-only &amp; stateless. Press{" "}
                  <kbd className="rounded border border-border bg-secondary px-1.5 py-0.5 font-mono text-[11px] text-foreground">
                    Enter
                  </kbd>{" "}
                  to fight.
                </p>
                <Button
                  type="submit"
                  size="lg"
                  disabled={isSubmitting}
                  className="arcade-shimmer font-arcade h-11 w-full cursor-pointer bg-gradient-to-r from-lime-400 via-emerald-300 to-lime-400 px-6 text-xs tracking-wider text-zinc-950 shadow-[0_0_24px_-4px_rgba(163,230,53,0.7)] transition-transform hover:-translate-y-0.5 hover:brightness-105 sm:w-auto sm:min-w-44"
                >
                  <Swords className="size-4" aria-hidden="true" />
                  {isSubmitting ? "LOADING..." : "BATTLE"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </motion.div>

      <section
        aria-label="Battle rounds overview"
        className="mt-6 space-y-3"
      >
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
          <div className="relative overflow-hidden rounded-xl border border-lime-400/25 bg-card/85 px-3 py-2.5">
            <div className="absolute inset-x-0 top-0 h-0.5 bg-lime-400/70" aria-hidden="true" />
            <div className="flex items-center justify-between text-[11px] font-semibold text-foreground">
              <span className="inline-flex items-center gap-1">
                <Activity className="size-3 text-lime-400" aria-hidden="true" />
                R1
              </span>
              <span className="font-mono text-lime-300">30 PTS</span>
            </div>
            <p className="mt-1 text-xs font-medium text-foreground/90">Contributions</p>
          </div>

          <div className="relative overflow-hidden rounded-xl border border-amber-300/25 bg-card/85 px-3 py-2.5">
            <div className="absolute inset-x-0 top-0 h-0.5 bg-amber-300/70" aria-hidden="true" />
            <div className="flex items-center justify-between text-[11px] font-semibold text-foreground">
              <span className="inline-flex items-center gap-1">
                <Flame className="size-3 text-amber-300" aria-hidden="true" />
                R2
              </span>
              <span className="font-mono text-amber-300">25 PTS</span>
            </div>
            <p className="mt-1 text-xs font-medium text-foreground/90">Streaks</p>
          </div>

          <div className="relative overflow-hidden rounded-xl border border-violet-400/25 bg-card/85 px-3 py-2.5">
            <div className="absolute inset-x-0 top-0 h-0.5 bg-violet-400/70" aria-hidden="true" />
            <div className="flex items-center justify-between text-[11px] font-semibold text-foreground">
              <span className="inline-flex items-center gap-1">
                <GitPullRequest className="size-3 text-violet-400" aria-hidden="true" />
                R3
              </span>
              <span className="font-mono text-violet-300">20 PTS</span>
            </div>
            <p className="mt-1 text-xs font-medium text-foreground/90">Collaboration</p>
          </div>

          <div className="relative overflow-hidden rounded-xl border border-amber-300/25 bg-card/85 px-3 py-2.5">
            <div className="absolute inset-x-0 top-0 h-0.5 bg-amber-300/70" aria-hidden="true" />
            <div className="flex items-center justify-between text-[11px] font-semibold text-foreground">
              <span className="inline-flex items-center gap-1">
                <Star className="size-3 text-amber-300" aria-hidden="true" />
                R4
              </span>
              <span className="font-mono text-amber-300">15 PTS</span>
            </div>
            <p className="mt-1 text-xs font-medium text-foreground/90">Project Reach</p>
          </div>

          <div className="relative col-span-2 overflow-hidden rounded-xl border border-emerald-400/25 bg-card/85 px-3 py-2.5 sm:col-span-1">
            <div className="absolute inset-x-0 top-0 h-0.5 bg-emerald-400/70" aria-hidden="true" />
            <div className="flex items-center justify-between text-[11px] font-semibold text-foreground">
              <span className="inline-flex items-center gap-1">
                <Clock className="size-3 text-emerald-300" aria-hidden="true" />
                R5
              </span>
              <span className="font-mono text-emerald-300">10 PTS</span>
            </div>
            <p className="mt-1 text-xs font-medium text-foreground/90">Account Age</p>
          </div>
        </div>

        <p className="flex items-center justify-center gap-1.5 text-center font-mono text-[11px] text-muted-foreground">
          <Code2 className="size-3.5 text-amber-300" aria-hidden="true" />
          Includes 1-year heatmaps (with private counts if public on profile) &amp; Most Used Languages
        </p>
      </section>
    </div>
  );
}
