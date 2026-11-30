import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export function BattleSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading GitHub battle"
      className="mx-auto w-full max-w-4xl space-y-5 px-4 py-8 sm:px-6"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="space-y-1.5">
          <Skeleton className="h-6 w-44" />
          <Skeleton className="h-3.5 w-52" />
        </div>
        <Skeleton className="h-8 w-28" />
      </div>

      <p className="font-arcade loading-shift text-[11px] tracking-wider uppercase">
        Pulling public GitHub receipts...
      </p>

      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-4">
        <Card className="arcade-card-lime border border-lime-400/30 bg-card/90 p-3 sm:p-4">
          <div className="flex items-center gap-3">
            <Skeleton className="size-11 shrink-0 rounded-full sm:size-14" />
            <div className="min-w-0 flex-1 space-y-2">
              <Skeleton className="h-4 w-20 sm:w-28" />
              <Skeleton className="h-3.5 w-16 sm:w-24" />
            </div>
          </div>
        </Card>

        <div
          className="vs-badge-pulse font-arcade flex size-8 shrink-0 items-center justify-center rounded-full border-2 border-background text-[9px] text-zinc-950 sm:size-10 sm:text-[11px]"
          aria-hidden="true"
        >
          VS
        </div>

        <Card className="arcade-card-violet border border-violet-400/30 bg-card/90 p-3 sm:p-4">
          <div className="flex items-center gap-3">
            <Skeleton className="size-11 shrink-0 rounded-full sm:size-14" />
            <div className="min-w-0 flex-1 space-y-2">
              <Skeleton className="h-4 w-20 sm:w-28" />
              <Skeleton className="h-3.5 w-16 sm:w-24" />
            </div>
          </div>
        </Card>
      </div>

      <div className="space-y-3">
        {[0, 1, 2].map((roundIdx) => (
          <Card key={roundIdx} className="border border-border/80 bg-card/90">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between gap-2">
                <Skeleton className="h-4 w-36" />
                <Skeleton className="h-5 w-24 rounded-full" />
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-3.5 w-full rounded-full" />
                </div>
                <div className="space-y-2">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-3.5 w-full rounded-full" />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="border border-border/80 bg-card/90 p-5">
        <div className="space-y-4">
          <Skeleton className="h-4 w-48" />
          <div className="grid grid-cols-2 gap-4">
            <Skeleton className="h-14 w-32" />
            <Skeleton className="h-14 w-32" />
          </div>
          <Skeleton className="h-12 w-full" />
        </div>
      </Card>
    </div>
  );
}
