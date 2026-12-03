"use client";

import { useEffect, useState } from "react";
import { Eye, Layers, Swords } from "lucide-react";
import type { AppStats } from "@/lib/stats";
import { STATS_UPDATED_EVENT } from "@/lib/stats-client";

interface LiveStatsStripProps {
  initialStats: AppStats;
}

const numberFormatter = new Intl.NumberFormat("en-US");

export function LiveStatsStrip({ initialStats }: LiveStatsStripProps) {
  const [stats, setStats] = useState<AppStats>(initialStats);

  useEffect(() => {
    let active = true;

    const handleStatsUpdated = (event: Event) => {
      const customEvent = event as CustomEvent<AppStats>;
      if (!customEvent.detail || !active) return;
      setStats((prev) => ({
        visits: Math.max(prev.visits, customEvent.detail.visits),
        battles: Math.max(prev.battles, customEvent.detail.battles),
        wraps: Math.max(prev.wraps, customEvent.detail.wraps),
      }));
    };

    window.addEventListener(STATS_UPDATED_EVENT, handleStatsUpdated);

    fetch("/api/stats", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok || !active) return;
        const fresh = (await res.json()) as Partial<AppStats>;
        if (
          typeof fresh.visits === "number" &&
          typeof fresh.battles === "number" &&
          typeof fresh.wraps === "number"
        ) {
          setStats((prev) => ({
            visits: Math.max(prev.visits, fresh.visits as number),
            battles: Math.max(prev.battles, fresh.battles as number),
            wraps: Math.max(prev.wraps, fresh.wraps as number),
          }));
        }
      })
      .catch(() => {
        // Keep SSR snapshot if refresh fails.
      });

    return () => {
      active = false;
      window.removeEventListener(STATS_UPDATED_EVENT, handleStatsUpdated);
    };
  }, []);

  const items = [
    {
      label: "Visits",
      value: stats.visits,
      icon: Eye,
    },
    {
      label: "Battles fought",
      value: stats.battles,
      icon: Swords,
    },
    {
      label: "Profiles wrapped",
      value: stats.wraps,
      icon: Layers,
    },
  ] as const;

  return (
    <section
      aria-label="Community activity counters"
      className="mx-auto w-full max-w-xl"
    >
      <div className="grid grid-cols-3 gap-px overflow-hidden rounded-2xl border border-border bg-border">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.label}
              className="flex flex-col items-center justify-center bg-card px-3 py-3 text-center sm:px-4 sm:py-3.5"
            >
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Icon className="size-3.5" strokeWidth={1.5} aria-hidden="true" />
                <span>{item.label}</span>
              </div>
              <p className="mt-1 font-mono text-lg font-semibold text-foreground tabular-nums sm:text-xl">
                {numberFormatter.format(item.value)}
              </p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
