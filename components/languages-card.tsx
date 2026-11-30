"use client";

import { Code2 } from "lucide-react";
import type { LanguageStat, ScoredFighter } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface LanguagesCardProps {
  left: ScoredFighter;
  right: ScoredFighter;
}

export function LanguagesCard({ left, right }: LanguagesCardProps) {
  if (!left.telemetry || !right.telemetry) {
    return null;
  }

  return (
    <Card className="overflow-hidden border border-border/90 bg-card/95">
      <CardHeader className="border-b border-border/65 bg-background/35 pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-base font-bold tracking-wide">
            <Code2 className="size-4 text-amber-300" aria-hidden="true" />
            Most Used Languages
          </CardTitle>
          <Badge variant="outline" className="font-mono text-[11px] text-muted-foreground">
            Owned public non-fork repos
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="grid gap-4 pt-4 md:grid-cols-2">
        <FighterLanguagePanel
          login={left.login}
          languages={left.telemetry.languages}
          accent="lime"
        />
        <FighterLanguagePanel
          login={right.login}
          languages={right.telemetry.languages}
          accent="violet"
        />
      </CardContent>
    </Card>
  );
}

function FighterLanguagePanel({
  login,
  languages,
  accent,
}: {
  login: string;
  languages: LanguageStat[];
  accent: "lime" | "violet";
}) {
  const isLime = accent === "lime";
  const topLang = languages[0];

  return (
    <div
      className={cn(
        "min-w-0 space-y-3 rounded-xl border p-3.5",
        isLime
          ? "border-lime-400/25 bg-lime-400/[0.03]"
          : "border-violet-400/25 bg-violet-400/[0.03]",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className={cn(
            "truncate font-mono text-xs font-semibold",
            isLime ? "text-lime-300" : "text-violet-300",
          )}
        >
          @{login}
        </span>
        {topLang && (
          <span className="font-mono text-[11px] text-muted-foreground">
            Top: <span className="font-semibold text-foreground">{topLang.name}</span>
          </span>
        )}
      </div>

      {languages.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          No language byte data across public non-fork repositories.
        </p>
      ) : (
        <>
          {/* Multi-color stacked bar */}
          <div
            className="flex h-3 w-full overflow-hidden rounded-full border border-border/70 bg-zinc-900"
            role="img"
            aria-label={`${login} top languages: ${languages.map((l) => `${l.name} ${l.percentage.toFixed(2)}%`).join(", ")}`}
          >
            {languages.map((lang) => (
              <div
                key={lang.name}
                title={`${lang.name}: ${lang.percentage.toFixed(2)}%`}
                style={{
                  width: `${Math.max(lang.percentage, 0.7)}%`,
                  backgroundColor: lang.color ?? "#94a3b8",
                }}
                className="h-full border-r border-background/60 last:border-r-0"
              />
            ))}
          </div>

          {/* 2-column percentage legend */}
          <ul className="grid grid-cols-2 gap-x-3 gap-y-1.5 font-mono text-xs">
            {languages.map((lang) => (
              <li key={lang.name} className="flex min-w-0 items-center gap-1.5">
                <span
                  className="size-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: lang.color ?? "#94a3b8" }}
                  aria-hidden="true"
                />
                <span className="truncate text-foreground/95">{lang.name}</span>
                <span className="ml-auto shrink-0 text-[11px] text-muted-foreground tabular-nums">
                  {lang.percentage.toFixed(2)}%
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
