export type StatEvent = "visit" | "battle" | "wrap";

export interface AppStats {
  visits: number;
  battles: number;
  wraps: number;
}

export interface StatsSnapshot extends AppStats {
  stars: number | null;
}

const DEFAULT_ABACUS_NAMESPACE = "allegedly-zeta-v1";
const STATS_CACHE_TTL_MS = 15_000;
const STARS_CACHE_TTL_MS = 300_000;
const REQUEST_TIMEOUT_MS = 1_500;
const GITHUB_REPO = "JChristian25/allegedly";

const STAT_KEY_MAP: Record<StatEvent, keyof AppStats> = {
  visit: "visits",
  battle: "battles",
  wrap: "wraps",
};

let cachedStats: { value: AppStats; expiresAt: number } | null = null;
let cachedStars: { value: number | null; expiresAt: number } | null = null;

export function resetStatsCachesForTests(): void {
  cachedStats = null;
  cachedStars = null;
}

export function isStatEvent(value: unknown): value is StatEvent {
  return value === "visit" || value === "battle" || value === "wrap";
}

function getRedisConfig(): { url: string; token: string } | null {
  const url = (
    process.env.KV_REST_API_URL ??
    process.env.UPSTASH_REDIS_REST_URL ??
    ""
  ).trim();
  const token = (
    process.env.KV_REST_API_TOKEN ??
    process.env.UPSTASH_REDIS_REST_TOKEN ??
    ""
  ).trim();

  if (!url || !token) return null;
  return { url: url.replace(/\/+$/, ""), token };
}

function getNamespace(): string {
  const raw = (process.env.STATS_NAMESPACE ?? DEFAULT_ABACUS_NAMESPACE).trim();
  const sanitized = raw.replace(/[^a-zA-Z0-9._-]/g, "");
  return sanitized || DEFAULT_ABACUS_NAMESPACE;
}

function toSafeCount(value: unknown): number {
  const parsed = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) return 0;
  return Math.floor(parsed);
}

async function fetchJsonWithTimeout(
  url: string,
  init: RequestInit,
  fetchImpl: typeof fetch,
): Promise<{ status: number; data: unknown }> {
  const response = await fetchImpl(url, {
    ...init,
    cache: "no-store",
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  let data: unknown = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }
  return { status: response.status, data };
}

async function readRedisStats(
  config: { url: string; token: string },
  fetchImpl: typeof fetch,
): Promise<AppStats | null> {
  const ns = getNamespace();
  const keys = [`${ns}:visits`, `${ns}:battles`, `${ns}:wraps`];
  try {
    const { status, data } = await fetchJsonWithTimeout(
      `${config.url}/mget/${keys.map(encodeURIComponent).join("/")}`,
      {
        headers: { Authorization: `Bearer ${config.token}` },
      },
      fetchImpl,
    );
    if (status < 200 || status >= 300 || !data || typeof data !== "object") {
      return null;
    }
    const result = (data as { result?: unknown }).result;
    if (!Array.isArray(result)) return null;
    return {
      visits: toSafeCount(result[0]),
      battles: toSafeCount(result[1]),
      wraps: toSafeCount(result[2]),
    };
  } catch {
    return null;
  }
}

async function incrementRedisStat(
  config: { url: string; token: string },
  field: keyof AppStats,
  fetchImpl: typeof fetch,
): Promise<number | null> {
  const ns = getNamespace();
  try {
    const { status, data } = await fetchJsonWithTimeout(
      `${config.url}/incr/${encodeURIComponent(`${ns}:${field}`)}`,
      {
        method: "POST",
        headers: { Authorization: `Bearer ${config.token}` },
      },
      fetchImpl,
    );
    if (status < 200 || status >= 300 || !data || typeof data !== "object") {
      return null;
    }
    return toSafeCount((data as { result?: unknown }).result);
  } catch {
    return null;
  }
}

async function readAbacusKey(
  namespace: string,
  key: keyof AppStats,
  fetchImpl: typeof fetch,
): Promise<number | null> {
  try {
    const { status, data } = await fetchJsonWithTimeout(
      `https://abacus.jasoncameron.dev/get/${encodeURIComponent(namespace)}/${encodeURIComponent(key)}`,
      { method: "GET" },
      fetchImpl,
    );
    if (status === 404) return 0;
    if (status < 200 || status >= 300 || !data || typeof data !== "object") {
      return null;
    }
    return toSafeCount((data as { value?: unknown }).value);
  } catch {
    return null;
  }
}

async function hitAbacusKey(
  namespace: string,
  key: keyof AppStats,
  fetchImpl: typeof fetch,
): Promise<number | null> {
  try {
    const { status, data } = await fetchJsonWithTimeout(
      `https://abacus.jasoncameron.dev/hit/${encodeURIComponent(namespace)}/${encodeURIComponent(key)}`,
      { method: "GET" },
      fetchImpl,
    );
    if (status < 200 || status >= 300 || !data || typeof data !== "object") {
      return null;
    }
    return toSafeCount((data as { value?: unknown }).value);
  } catch {
    return null;
  }
}

export async function getStats(
  deps?: { fetchImpl?: typeof fetch; bypassCache?: boolean },
): Promise<AppStats> {
  const now = Date.now();
  if (!deps?.bypassCache && cachedStats && now < cachedStats.expiresAt) {
    return cachedStats.value;
  }

  const fetchImpl = deps?.fetchImpl ?? fetch;
  const fallback = cachedStats?.value ?? { visits: 0, battles: 0, wraps: 0 };

  const redis = getRedisConfig();
  if (redis) {
    const next = await readRedisStats(redis, fetchImpl);
    if (next) {
      cachedStats = { value: next, expiresAt: now + STATS_CACHE_TTL_MS };
      return next;
    }
    return fallback;
  }

  const ns = getNamespace();
  const [visits, battles, wraps] = await Promise.all([
    readAbacusKey(ns, "visits", fetchImpl),
    readAbacusKey(ns, "battles", fetchImpl),
    readAbacusKey(ns, "wraps", fetchImpl),
  ]);

  if (visits === null && battles === null && wraps === null) {
    return fallback;
  }

  const next: AppStats = {
    visits: visits ?? fallback.visits,
    battles: battles ?? fallback.battles,
    wraps: wraps ?? fallback.wraps,
  };
  cachedStats = { value: next, expiresAt: now + STATS_CACHE_TTL_MS };
  return next;
}

export async function incrementStat(
  event: StatEvent,
  deps?: { fetchImpl?: typeof fetch },
): Promise<AppStats> {
  const fetchImpl = deps?.fetchImpl ?? fetch;
  const field = STAT_KEY_MAP[event];
  const base = await getStats({ fetchImpl });

  const redis = getRedisConfig();
  let updatedCount: number | null = null;

  if (redis) {
    updatedCount = await incrementRedisStat(redis, field, fetchImpl);
  } else {
    updatedCount = await hitAbacusKey(getNamespace(), field, fetchImpl);
  }

  const next: AppStats = {
    ...base,
    [field]: updatedCount !== null ? updatedCount : base[field] + 1,
  };
  cachedStats = { value: next, expiresAt: Date.now() + STATS_CACHE_TTL_MS };
  return next;
}

export async function getRepoStars(
  deps?: { fetchImpl?: typeof fetch; bypassCache?: boolean },
): Promise<number | null> {
  const now = Date.now();
  if (!deps?.bypassCache && cachedStars && now < cachedStars.expiresAt) {
    return cachedStars.value;
  }

  const fetchImpl = deps?.fetchImpl ?? fetch;
  const token = (process.env.GITHUB_TOKEN ?? "").trim();
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "allegedly-app",
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  try {
    const { status, data } = await fetchJsonWithTimeout(
      `https://api.github.com/repos/${GITHUB_REPO}`,
      { headers },
      fetchImpl,
    );
    if (status < 200 || status >= 300 || !data || typeof data !== "object") {
      return cachedStars?.value ?? null;
    }
    const rawStars = (data as { stargazers_count?: unknown }).stargazers_count;
    const stars = typeof rawStars === "number" ? toSafeCount(rawStars) : null;
    cachedStars = { value: stars, expiresAt: now + STARS_CACHE_TTL_MS };
    return stars;
  } catch {
    return cachedStars?.value ?? null;
  }
}

export async function getStatsSnapshot(
  deps?: { fetchImpl?: typeof fetch },
): Promise<StatsSnapshot> {
  const [stats, stars] = await Promise.all([
    getStats(deps),
    getRepoStars(deps),
  ]);
  return { ...stats, stars };
}
