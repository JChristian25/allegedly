"use client";

import Link from "next/link";
import { AlertCircle, ArrowLeft, RotateCcw } from "lucide-react";
import type { BattleErrorResponse, BattleMode } from "@/lib/types";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";

interface BattleErrorProps {
  error: BattleErrorResponse;
  rawLeft: string;
  rawRight: string;
  mode?: BattleMode;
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
  mode = "standard",
  onRetry,
}: BattleErrorProps) {
  const editParams = new URLSearchParams();
  if (rawLeft) editParams.set("left", rawLeft);
  if (rawRight) editParams.set("right", rawRight);
  if (mode !== "standard") editParams.set("mode", mode);
  const editHref = editParams.toString() ? `/?${editParams.toString()}` : "/";

  const isTransient =
    error.code === "RATE_LIMITED" ||
    error.code === "GITHUB_UNAVAILABLE" ||
    error.code === "NOT_CONFIGURED";
  const affectedSide = sideLabel(error.side);

  return (
    <div className="mx-auto flex min-h-svh w-full max-w-2xl flex-col justify-center px-4 py-10 sm:px-6">
      <Card className="gap-0 overflow-hidden rounded-2xl border border-destructive/40 bg-card py-0 ring-0">
        <CardHeader className="border-b border-border p-5 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="font-mono text-lg font-medium text-foreground">
              {ERROR_TITLES[error.code]}
            </CardTitle>
            <div className="flex flex-wrap items-center gap-2">
              {affectedSide && (
                <Badge variant="outline" className="font-mono text-xs font-normal">
                  {affectedSide}
                </Badge>
              )}
              <Badge variant="destructive" className="font-mono text-xs font-medium">
                {error.code}
              </Badge>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4 p-5 sm:p-6">
          <Alert variant="destructive">
            <AlertCircle className="size-4" strokeWidth={1.5} aria-hidden="true" />
            <AlertTitle>{ERROR_TITLES[error.code]}</AlertTitle>
            <AlertDescription className="space-y-1">
              <p>{error.message}</p>
              {error.code === "RATE_LIMITED" && error.retryAfterSeconds !== undefined && (
                <p className="font-mono text-xs">
                  Suggested wait: ~{error.retryAfterSeconds}s before retrying
                </p>
              )}
            </AlertDescription>
          </Alert>

          {(rawLeft || rawRight) && (
            <div className="grid gap-3 rounded-lg bg-[#07080d] p-4 text-xs sm:grid-cols-2">
              <div className="min-w-0">
                <span className="font-mono font-medium text-lime-300">
                  P1 Left:{" "}
                </span>
                <span className="truncate font-mono text-foreground">
                  {rawLeft || "(empty)"}
                </span>
              </div>
              <div className="min-w-0">
                <span className="font-mono font-medium text-orange-300">
                  P2 Right:{" "}
                </span>
                <span className="truncate font-mono text-foreground">
                  {rawRight || "(empty)"}
                </span>
              </div>
            </div>
          )}
        </CardContent>

        <CardFooter className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-5 py-4 sm:px-6">
          <div className="flex flex-wrap items-center gap-2">
            {isTransient && onRetry ? (
              <>
                <Button
                  type="button"
                  onClick={onRetry}
                  className="cursor-pointer rounded-lg bg-[#eef0f5] text-sm font-medium text-[#0b0d14] shadow-[inset_0_1px_0_rgba(255,255,255,0.4)] transition-[background-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-white active:scale-[0.98]"
                >
                  <RotateCcw className="size-4" strokeWidth={1.5} aria-hidden="true" />
                  Retry
                </Button>
                <Button
                  asChild
                  variant="outline"
                  className="rounded-lg text-sm font-normal transition-colors duration-150"
                >
                  <Link href={editHref}>
                    <ArrowLeft className="size-4 text-muted-foreground" strokeWidth={1.5} aria-hidden="true" />
                    Edit matchup
                  </Link>
                </Button>
              </>
            ) : (
              <Button
                asChild
                className="rounded-lg bg-[#eef0f5] text-sm font-medium text-[#0b0d14] shadow-[inset_0_1px_0_rgba(255,255,255,0.4)] transition-[background-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-white active:scale-[0.98]"
              >
                <Link href={editHref}>
                  <ArrowLeft className="size-4" strokeWidth={1.5} aria-hidden="true" />
                  Edit matchup
                </Link>
              </Button>
            )}
          </div>

          <Button asChild variant="ghost" size="sm" className="rounded-lg text-xs font-normal">
            <Link href="/">New battle</Link>
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
