import { fetchGitHubBattleProfiles } from "./github";
import { validateBattleSearchParams } from "./handles";
import { parseBattleMode, scoreBattle } from "./scoring";
import type { BattleErrorResponse, BattleSuccessResponse } from "./types";

export const BATTLE_SUCCESS_CACHE_CONTROL =
  "public, max-age=0, s-maxage=300, stale-while-revalidate=600";

export type BattleServiceResult =
  | {
      status: 200;
      cacheControl: string;
      body: BattleSuccessResponse;
      retryAfterSeconds?: undefined;
    }
  | {
      status: 400 | 404 | 429 | 502 | 503;
      cacheControl: "no-store";
      body: BattleErrorResponse;
      retryAfterSeconds?: number;
    };

export async function executeBattleRequest(
  searchParams: URLSearchParams,
  deps?: {
    token?: string;
    fetchFn?: typeof fetch;
    contribsFetchFn?: typeof fetch | null;
    now?: Date;
    timeoutMs?: number;
  },
): Promise<BattleServiceResult> {
  const validation = validateBattleSearchParams(searchParams);
  if (!validation.ok) {
    return {
      status: 400,
      cacheControl: "no-store",
      body: validation.error,
    };
  }

  const modeValues = searchParams.getAll("mode");
  if (modeValues.length > 1) {
    return {
      status: 400,
      cacheControl: "no-store",
      body: {
        code: "INVALID_INPUT",
        message: "Malformed query parameters: provide a single mode value.",
      },
    };
  }

  const modeResult = parseBattleMode(modeValues[0] ?? null);
  if (!modeResult.ok) {
    return {
      status: 400,
      cacheControl: "no-store",
      body: modeResult.error,
    };
  }

  const rawToken =
    deps?.token !== undefined ? deps.token : (process.env.GITHUB_TOKEN ?? "");
  const token = rawToken.trim();

  if (!token) {
    return {
      status: 503,
      cacheControl: "no-store",
      body: {
        code: "NOT_CONFIGURED",
        message:
          "GitHub integration is not configured. Set GITHUB_TOKEN on the server.",
      },
    };
  }

  const fetchResult = await fetchGitHubBattleProfiles({
    left: validation.left,
    right: validation.right,
    token,
    now: deps?.now,
    fetchFn: deps?.fetchFn,
    contribsFetchFn: deps?.contribsFetchFn,
    timeoutMs: deps?.timeoutMs,
  });

  if (!fetchResult.ok) {
    return {
      status: fetchResult.status,
      cacheControl: "no-store",
      retryAfterSeconds: fetchResult.retryAfterSeconds,
      body: fetchResult.error,
    };
  }

  if (fetchResult.left.id === fetchResult.right.id) {
    return {
      status: 400,
      cacheControl: "no-store",
      body: {
        code: "INVALID_INPUT",
        side: "both",
        message:
          "Both handles resolve to the same GitHub account. Choose two different players.",
      },
    };
  }

  const scored = scoreBattle(fetchResult.left, fetchResult.right, {
    window: fetchResult.window,
    fetchedAt: fetchResult.fetchedAt,
    mode: modeResult.mode,
  });

  return {
    status: 200,
    cacheControl: BATTLE_SUCCESS_CACHE_CONTROL,
    body: scored,
  };
}
