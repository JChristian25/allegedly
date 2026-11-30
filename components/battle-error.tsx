"use client";

import Link from "next/link";
import { AlertCircle, ArrowLeft, RotateCcw } from "lucide-react";
import type { BattleErrorResponse } from "@/lib/types";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";

interface BattleErrorProps {
  error: BattleErrorResponse;
  rawLeft: string;
  rawRight: string;
  onRetry?: () => void;
}

const ERROR_TITLES: Record<BattleErrorResponse["code"], string> = {
  INVALID_INPUT: "Invalid matchup inputs",
  PROFILE_NOT_FOUND: "GitHub profile not found",
  RATE_LIMITED: "GitHub rate limit reached",
  GITHUB_UNAVAILABLE: "GitHub stats unavailable",
  NOT_CONFIGURED: "Server token not configured",
};

function sideLabel(side: BattleErrorResponse["side"]): string | null {
  if (side === "left") return "Left fighter";
  if (side === "right") return "Right fighter";
  if (side === "both") return "Both fighters";
  return null;
}

export function BattleError({
  error,
  rawLeft,
  rawRight,
  onRetry,
}: BattleErrorProps) {
  const editParams = new URLSearchParams();
  if (rawLeft) editParams.set("left", rawLeft);
  if (rawRight) editParams.set("right", rawRight);
  const editHref = editParams.toString() ? `/?${editParams.toString()}` : "/";

  const isTransient =
    error.code === "RATE_LIMITED" ||
    error.code === "GITHUB_UNAVAILABLE" ||
    error.code === "NOT_CONFIGURED";
  const affectedSide = sideLabel(error.side);

  return (
    <div className="mx-auto flex min-h-svh w-full max-w-2xl flex-col justify-center px-4 py-10 sm:px-6">
      <Card className="overflow-hidden border border-destructive/45 bg-card/95 shadow-[0_24px_70px_-20px_rgba(0,0,0,0.85),0_0_32px_-14px_rgba(248,113,113,0.45)]">
        <div
          className="h-1 w-full bg-gradient-to-r from-destructive via-amber-400 to-destructive"
          aria-hidden="true"
        />

        <CardHeader className="border-b border-border/70 pb-4">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <span className="font-arcade text-[10px] tracking-wider text-destructive uppercase">
              Round Halted // Error
            </span>
            <div className="flex items-center gap-2">
              {affectedSide && (
                <Badge variant="outline" className="font-mono text-xs">
                  {affectedSide}
                </Badge>
              )}
              <Badge variant="destructive" className="font-mono text-[11px]">
                {error.code}
              </Badge>
            </div>
          </div>
          <CardTitle className="font-mono text-lg">
            {ERROR_TITLES[error.code]}
          </CardTitle>
        </CardHeader>

        <CardContent className="space-y-4 pt-5">
          <Alert variant="destructive">
            <AlertCircle className="size-4" aria-hidden="true" />
            <AlertTitle>{ERROR_TITLES[error.code]}</AlertTitle>
            <AlertDescription className="space-y-1">
              <p>{error.message}</p>
              {error.code === "RATE_LIMITED" && error.retryAfterSeconds !== undefined && (
                <p className="font-mono text-xs">
                  Suggested wait: ~{error.retryAfterSeconds}s before retrying.
                </p>
              )}
            </AlertDescription>
          </Alert>

          {(rawLeft || rawRight) && (
            <div className="grid gap-2 rounded-lg border border-border/80 bg-background/60 p-3 text-xs sm:grid-cols-2">
              <div className="min-w-0">
                <span className="font-mono text-lime-300 uppercase">P1 Left: </span>
                <span className="truncate font-mono text-foreground">
                  {rawLeft || "(empty)"}
                </span>
              </div>
              <div className="min-w-0">
                <span className="font-mono text-violet-300 uppercase">P2 Right: </span>
                <span className="truncate font-mono text-foreground">
                  {rawRight || "(empty)"}
                </span>
              </div>
            </div>
          )}
        </CardContent>

        <CardFooter className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {isTransient && onRetry ? (
              <>
                <Button
                  type="button"
                  onClick={onRetry}
                  className="cursor-pointer bg-lime-400 font-semibold text-zinc-950 shadow-[0_0_18px_-4px_rgba(163,230,53,0.6)] hover:bg-lime-300"
                >
                  <RotateCcw className="size-4" aria-hidden="true" />
                  Retry
                </Button>
                <Button asChild variant="outline">
                  <Link href={editHref}>
                    <ArrowLeft className="size-4" aria-hidden="true" />
                    Edit matchup
                  </Link>
                </Button>
              </>
            ) : (
              <Button
                asChild
                className="bg-lime-400 font-semibold text-zinc-950 shadow-[0_0_18px_-4px_rgba(163,230,53,0.6)] hover:bg-lime-300"
              >
                <Link href={editHref}>
                  <ArrowLeft className="size-4" aria-hidden="true" />
                  Edit matchup
                </Link>
              </Button>
            )}
          </div>

          <Button asChild variant="ghost" size="sm">
            <Link href="/">New battle</Link>
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
