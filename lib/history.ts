import type { BattleMode, RoundOutcome } from "./types";

export const RECENT_BATTLES_STORAGE_KEY = "allegedly:recent-battles:v1";
const MAX_RECENT_BATTLES = 8;

export interface RecentBattleEntry {
  leftLogin: string;
  rightLogin: string;
  leftTotal: number;
  rightTotal: number;
  winner: RoundOutcome;
  mode: BattleMode;
  savedAt: string;
}

const SERVER_EMPTY_SNAPSHOT: RecentBattleEntry[] = [];
const listeners = new Set<() => void>();

let cachedRawJson: string | null | undefined;
let cachedEntries: RecentBattleEntry[] = SERVER_EMPTY_SNAPSHOT;

function isValidEntry(item: unknown): item is RecentBattleEntry {
  if (typeof item !== "object" || item === null || Array.isArray(item)) {
    return false;
  }
  const r = item as Record<string, unknown>;
  return (
    typeof r.leftLogin === "string" &&
    typeof r.rightLogin === "string" &&
    typeof r.leftTotal === "number" &&
    typeof r.rightTotal === "number" &&
    (r.winner === "left" || r.winner === "right" || r.winner === "draw") &&
    (r.mode === "standard" || r.mode === "grind" || r.mode === "oss") &&
    typeof r.savedAt === "string"
  );
}

function readFromStorage(): RecentBattleEntry[] {
  if (typeof window === "undefined") {
    return SERVER_EMPTY_SNAPSHOT;
  }

  try {
    const raw = window.localStorage.getItem(RECENT_BATTLES_STORAGE_KEY);
    if (raw === cachedRawJson) {
      return cachedEntries;
    }

    cachedRawJson = raw;
    if (!raw) {
      cachedEntries = SERVER_EMPTY_SNAPSHOT;
      return cachedEntries;
    }

    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      cachedEntries = SERVER_EMPTY_SNAPSHOT;
      return cachedEntries;
    }

    cachedEntries = parsed.filter(isValidEntry).slice(0, MAX_RECENT_BATTLES);
    return cachedEntries;
  } catch {
    return SERVER_EMPTY_SNAPSHOT;
  }
}

function emitChange() {
  for (const listener of listeners) {
    listener();
  }
}

export function getRecentBattlesSnapshot(): RecentBattleEntry[] {
  return readFromStorage();
}

export function getServerRecentBattlesSnapshot(): RecentBattleEntry[] {
  return SERVER_EMPTY_SNAPSHOT;
}

export function subscribeRecentBattles(listener: () => void): () => void {
  listeners.add(listener);

  const onStorage = (event: StorageEvent) => {
    if (event.key === RECENT_BATTLES_STORAGE_KEY || event.key === null) {
      cachedRawJson = undefined;
      listener();
    }
  };

  if (typeof window !== "undefined") {
    window.addEventListener("storage", onStorage);
  }

  return () => {
    listeners.delete(listener);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", onStorage);
    }
  };
}

export function saveRecentBattle(entry: RecentBattleEntry): void {
  if (typeof window === "undefined") return;

  try {
    const current = readFromStorage();
    const filtered = current.filter(
      (item) =>
        !(
          item.leftLogin.toLowerCase() === entry.leftLogin.toLowerCase() &&
          item.rightLogin.toLowerCase() === entry.rightLogin.toLowerCase() &&
          item.mode === entry.mode
        ),
    );
    const next = [entry, ...filtered].slice(0, MAX_RECENT_BATTLES);
    const serialized = JSON.stringify(next);
    window.localStorage.setItem(RECENT_BATTLES_STORAGE_KEY, serialized);
    cachedRawJson = serialized;
    cachedEntries = next;
    emitChange();
  } catch {
    // Ignore storage quota / privacy-mode errors.
  }
}

export function clearRecentBattles(): void {
  if (typeof window === "undefined") return;

  try {
    window.localStorage.removeItem(RECENT_BATTLES_STORAGE_KEY);
    cachedRawJson = null;
    cachedEntries = SERVER_EMPTY_SNAPSHOT;
    emitChange();
  } catch {
    // Ignore storage errors.
  }
}
