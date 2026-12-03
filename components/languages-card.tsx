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
    <Card className="gap-0 overflow-hidden rounded-2xl border border-border bg-card py-0 ring-0">
      <CardHeader className="border-b border-border p-5 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-base font-medium text-foreground">
            <Code2
              className="size-4 text-muted-foreground"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            Most used languages
          </CardTitle>
          <Badge variant="outline" className="font-mono text-xs font-normal text-muted-foreground">
            Owned public non-fork repos
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="grid divide-y divide-border p-0 md:grid-cols-2 md:divide-x md:divide-y-0">
        <FighterLanguagePanel
          login={left.login}
          languages={left.telemetry.languages}
          accent="lime"
        />
        <FighterLanguagePanel
          login={right.login}
          languages={right.telemetry.languages}
          accent="orange"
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
  accent: "lime" | "orange";
}) {
  const isLime = accent === "lime";
  const topLang = languages[0];

  return (
    <div className="min-w-0 space-y-3 p-5">
      <div className="flex items-center justify-between gap-2">
        <span
          className={cn(
            "truncate font-mono text-xs font-medium",
            isLime ? "text-lime-300" : "text-orange-300",
          )}
        >
          @{login}
        </span>
        {topLang && (
          <span className="font-mono text-xs text-muted-foreground">
            Top <span className="font-medium text-foreground">{topLang.name}</span>
          </span>
        )}
      </div>

      {languages.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          No language byte data across public non-fork repositories
        </p>
      ) : (
        <>
          {/* Multi-color stacked bar */}
          <div
            className="flex h-3 w-full overflow-hidden rounded-full border border-border bg-[#07080d]"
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
          <ul className="grid grid-cols-2 gap-x-3 gap-y-2 font-mono text-xs">
            {languages.map((lang) => (
              <li key={lang.name} className="flex min-w-0 items-center gap-2">
                <span
                  className="size-2 shrink-0 rounded-full"
                  style={{ backgroundColor: lang.color ?? "#94a3b8" }}
                  aria-hidden="true"
                />
                <span className="truncate text-foreground/95">{lang.name}</span>
                <span className="ml-auto shrink-0 text-xs text-muted-foreground tabular-nums">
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
