"use client";

import type { AppStats, StatEvent } from "./stats";

export const STATS_UPDATED_EVENT = "allegedly:stats-updated";

export function trackStatEvent(event: StatEvent, dedupeKey?: string): void {
  if (typeof window === "undefined") return;

  const storageKey = dedupeKey
    ? `allegedly:stat:${event}:${dedupeKey}`
    : `allegedly:stat:${event}`;

  try {
    if (window.sessionStorage.getItem(storageKey)) {
      return;
    }
    window.sessionStorage.setItem(storageKey, "1");
  } catch {
    // Ignore storage quota or private mode restrictions.
  }

  fetch("/api/stats", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ event }),
    keepalive: true,
  })
    .then(async (response) => {
      if (!response.ok) return;
      const updated = (await response.json()) as AppStats;
      window.dispatchEvent(
        new CustomEvent<AppStats>(STATS_UPDATED_EVENT, { detail: updated }),
      );
    })
    .catch(() => {
      // Telemetry failure must never interrupt gameplay or Wrapped rendering.
    });
}
