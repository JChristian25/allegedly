"use client";

import { motion } from "motion/react";
import { Radar, Shield } from "lucide-react";
import { BATTLE_MODE_CONFIGS } from "@/lib/scoring";
import type { BattleSuccessResponse, RoundKey } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface RadarChartProps {
  data: BattleSuccessResponse;
  instant: boolean;
}

const AXIS_LABELS: Record<RoundKey, string> = {
  contributions: "Contribs",
  consistency: "Streaks",
  collaboration: "Collab",
  reach: "Reach",
  tenure: "OG age",
};

const CX = 190;
const CY = 158;
const RADIUS = 98;
const RINGS = [0.25, 0.5, 0.75, 1];
const UNSLOP_EASE = [0.22, 1, 0.36, 1] as const;

function polarPoint(index: number, totalAxes: number, ratio: number) {
  // Start from top (-90 deg) and move clockwise.
  const angle = -Math.PI / 2 + (index * 2 * Math.PI) / totalAxes;
  return {
    x: CX + Math.cos(angle) * RADIUS * ratio,
    y: CY + Math.sin(angle) * RADIUS * ratio,
  };
}

function polygonPoints(ratios: number[]): string {
  return ratios
    .map((ratio, idx) => {
      const pt = polarPoint(idx, ratios.length, Math.max(0.03, Math.min(1, ratio)));
      return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
    })
    .join(" ");
}

export function RadarChart({ data, instant }: RadarChartProps) {
  const { left, right } = data.fighters;
  const modeLabel = BATTLE_MODE_CONFIGS[data.mode].label;

  const leftRatios = data.rounds.map((round) =>
    round.maxPoints > 0 ? Math.min(1, round.leftPoints / round.maxPoints) : 0,
  );
  const rightRatios = data.rounds.map((round) =>
    round.maxPoints > 0 ? Math.min(1, round.rightPoints / round.maxPoints) : 0,
  );

  const leftPoly = polygonPoints(leftRatios);
  const rightPoly = polygonPoints(rightRatios);

  return (
    <Card className="gap-0 overflow-hidden rounded-2xl border border-border bg-card py-0 ring-0">
      <CardHeader className="border-b border-border p-5 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-base font-medium text-foreground">
            <Radar
              className="size-4 text-muted-foreground"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            Fighter shape &amp; archetypes
          </CardTitle>
          <Badge variant="outline" className="font-mono text-xs font-normal text-muted-foreground">
            {modeLabel} weights (% of round cap)
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="grid items-center gap-6 p-5 sm:p-6 md:grid-cols-[1.05fr_1fr]">
        {/* 5-Axis SVG Spider Chart */}
        <div className="mx-auto w-full max-w-[360px]">
          <svg
            viewBox="0 0 380 310"
            role="img"
            aria-label={`5-axis stat radar chart comparing @${left.login} and @${right.login}`}
            className="h-auto w-full"
          >
            {/* Concentric pentagon rings */}
            {RINGS.map((ring) => (
              <polygon
                key={ring}
                points={polygonPoints(data.rounds.map(() => ring))}
                fill="none"
                stroke="rgba(238, 240, 245, 0.1)"
                strokeWidth="1"
              />
            ))}

            {/* Radial spokes & labels */}
            {data.rounds.map((round, idx) => {
              const outer = polarPoint(idx, data.rounds.length, 1);
              const labelPt = polarPoint(idx, data.rounds.length, 1.24);
              const anchor =
                Math.abs(labelPt.x - CX) < 12
                  ? "middle"
                  : labelPt.x > CX
                    ? "start"
                    : "end";

              return (
                <g key={round.key}>
                  <line
                    x1={CX}
                    y1={CY}
                    x2={outer.x}
                    y2={outer.y}
                    stroke="rgba(238, 240, 245, 0.1)"
                    strokeWidth="1"
                  />
                  <text
                    x={labelPt.x}
                    y={labelPt.y + 4}
                    textAnchor={anchor}
                    fill="#949cb0"
                    fontSize="12"
                    fontFamily="var(--font-mono), monospace"
                    fontWeight="500"
                  >
                    {AXIS_LABELS[round.key]}
                  </text>
                </g>
              );
            })}

            {/* Right fighter polygon (orange) */}
            <motion.polygon
              points={rightPoly}
              fill="rgba(251, 146, 60, 0.22)"
              stroke="#fb923c"
              strokeWidth="2.2"
              initial={instant ? false : { opacity: 0, scale: 0.78 }}
              animate={{ opacity: 1, scale: 1 }}
              style={{ transformOrigin: `${CX}px ${CY}px` }}
              transition={{ duration: instant ? 0 : 0.42, ease: UNSLOP_EASE }}
            />

            {/* Left fighter polygon (lime) */}
            <motion.polygon
              points={leftPoly}
              fill="rgba(163, 230, 53, 0.24)"
              stroke="#a3e635"
              strokeWidth="2.2"
              initial={instant ? false : { opacity: 0, scale: 0.78 }}
              animate={{ opacity: 1, scale: 1 }}
              style={{ transformOrigin: `${CX}px ${CY}px` }}
              transition={{
                duration: instant ? 0 : 0.42,
                delay: instant ? 0 : 0.06,
                ease: UNSLOP_EASE,
              }}
            />

            {/* Vertex dots */}
            {rightRatios.map((ratio, idx) => {
              const pt = polarPoint(
                idx,
                rightRatios.length,
                Math.max(0.03, Math.min(1, ratio)),
              );
              return (
                <circle
                  key={`r-${idx}`}
                  cx={pt.x}
                  cy={pt.y}
                  r="3.5"
                  fill="#fdba74"
                  stroke="#0b0d14"
                  strokeWidth="1"
                />
              );
            })}
            {leftRatios.map((ratio, idx) => {
              const pt = polarPoint(
                idx,
                leftRatios.length,
                Math.max(0.03, Math.min(1, ratio)),
              );
              return (
                <circle
                  key={`l-${idx}`}
                  cx={pt.x}
                  cy={pt.y}
                  r="3.5"
                  fill="#bef264"
                  stroke="#0b0d14"
                  strokeWidth="1"
                />
              );
            })}
          </svg>
        </div>

        {/* Flattened Archetype Profiles & Axis Breakdown */}
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-lg bg-[#07080d] p-4">
              <p className="flex items-center gap-2 truncate font-mono text-xs font-medium text-lime-300">
                <span className="size-2 shrink-0 rounded-full bg-lime-400" aria-hidden="true" />
                <span className="truncate">@{left.login}</span>
              </p>
              <p className="mt-2 flex items-center gap-2 text-sm font-medium text-foreground">
                <Shield
                  className="size-4 shrink-0 text-muted-foreground"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                <span className="truncate">{left.archetype.title}</span>
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {left.archetype.tagline}
              </p>
            </div>

            <div className="rounded-lg bg-[#07080d] p-4">
              <p className="flex items-center gap-2 truncate font-mono text-xs font-medium text-orange-300">
                <span className="size-2 shrink-0 rounded-full bg-orange-400" aria-hidden="true" />
                <span className="truncate">@{right.login}</span>
              </p>
              <p className="mt-2 flex items-center gap-2 text-sm font-medium text-foreground">
                <Shield
                  className="size-4 shrink-0 text-muted-foreground"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                <span className="truncate">{right.archetype.title}</span>
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {right.archetype.tagline}
              </p>
            </div>
          </div>

          <div className="divide-y divide-border rounded-lg bg-[#07080d] px-4 py-2 font-mono text-xs tabular-nums">
            {data.rounds.map((round, idx) => {
              const lPct = Math.round(leftRatios[idx] * 100);
              const rPct = Math.round(rightRatios[idx] * 100);
              return (
                <div
                  key={round.key}
                  className="grid grid-cols-[1fr_auto_auto] items-center gap-3 py-2"
                >
                  <span className="text-muted-foreground">{AXIS_LABELS[round.key]}</span>
                  <span
                    className={cn(
                      "min-w-11 text-right font-medium",
                      lPct > rPct ? "text-lime-300" : "text-foreground/85",
                    )}
                  >
                    {lPct}%
                  </span>
                  <span
                    className={cn(
                      "min-w-11 text-right font-medium",
                      rPct > lPct ? "text-orange-300" : "text-foreground/85",
                    )}
                  >
                    {rPct}%
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
