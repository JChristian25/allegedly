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
        <div className="space-y-2">
          <Skeleton className="h-6 w-44" />
          <Skeleton className="h-4 w-52" />
        </div>
        <Skeleton className="h-8 w-28" />
      </div>

      <p className="font-mono text-xs font-medium text-muted-foreground">
        Pulling public GitHub receipts
      </p>

      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 sm:gap-4">
        <Card className="rounded-2xl border border-border bg-card p-4 ring-0 sm:p-5">
          <div className="flex items-center gap-3">
            <Skeleton className="size-12 shrink-0 rounded-full sm:size-14" />
            <div className="min-w-0 flex-1 space-y-2">
              <Skeleton className="h-4 w-20 sm:w-28" />
              <Skeleton className="h-4 w-16 sm:w-24" />
            </div>
          </div>
        </Card>

        <div
          className="flex size-10 shrink-0 items-center justify-center rounded-full border border-border bg-[#07080d] font-mono text-xs font-semibold text-foreground sm:size-11"
          aria-hidden="true"
        >
          VS
        </div>

        <Card className="rounded-2xl border border-border bg-card p-4 ring-0 sm:p-5">
          <div className="flex items-center gap-3">
            <Skeleton className="size-12 shrink-0 rounded-full sm:size-14" />
            <div className="min-w-0 flex-1 space-y-2">
              <Skeleton className="h-4 w-20 sm:w-28" />
              <Skeleton className="h-4 w-16 sm:w-24" />
            </div>
          </div>
        </Card>
      </div>

      <div className="space-y-3">
        {[0, 1, 2].map((roundIdx) => (
          <Card key={roundIdx} className="gap-0 rounded-2xl border border-border bg-card py-0 ring-0">
            <CardHeader className="p-4 pb-2 sm:px-5">
              <div className="flex items-center justify-between gap-2">
                <Skeleton className="h-4 w-36" />
                <Skeleton className="h-5 w-24 rounded-full" />
              </div>
            </CardHeader>
            <CardContent className="space-y-3 p-4 pt-2 sm:px-5 sm:pb-5">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-3 w-full rounded-full" />
                </div>
                <div className="space-y-2">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-3 w-full rounded-full" />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="rounded-2xl border border-border bg-card p-5 ring-0">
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
