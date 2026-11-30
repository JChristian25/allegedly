import type { BattleErrorResponse } from "./types";

export const HANDLE_REGEX = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/;

export type HandleNormalizationResult =
  | { ok: true; handle: string; raw: string }
  | { ok: false; error: string; raw: string };

export type BattleInputValidationResult =
  | {
      ok: true;
      left: string;
      right: string;
      leftRaw: string;
      rightRaw: string;
    }
  | {
      ok: false;
      leftError?: string;
      rightError?: string;
      error: BattleErrorResponse;
    };

/**
 * Normalize a user-supplied GitHub handle, @handle, or HTTPS github.com profile URL
 * into a lowercase lookup key without making any network requests.
 */
export function normalizeGitHubHandle(
  raw: string | null | undefined,
): HandleNormalizationResult {
  if (typeof raw !== "string") {
    return { ok: false, error: "Enter a GitHub handle or profile URL.", raw: "" };
  }

  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, error: "Enter a GitHub handle or profile URL.", raw: "" };
  }

  const looksLikeUrl =
    trimmed.includes("://") || /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed);

  if (looksLikeUrl) {
    return normalizeGitHubProfileUrl(trimmed);
  }

  const candidate = trimmed.startsWith("@") ? trimmed.slice(1) : trimmed;
  if (!HANDLE_REGEX.test(candidate)) {
    return {
      ok: false,
      error:
        "Use a valid GitHub handle (1–39 letters, digits, or hyphens) or an https://github.com/<handle> URL.",
      raw: trimmed,
    };
  }

  return {
    ok: true,
    handle: candidate.toLowerCase(),
    raw: trimmed,
  };
}

function normalizeGitHubProfileUrl(trimmed: string): HandleNormalizationResult {
  const schemeSeparatorIndex = trimmed.indexOf("://");
  if (schemeSeparatorIndex === -1) {
    return {
      ok: false,
      error: "Profile URLs must use https://github.com/<handle>.",
      raw: trimmed,
    };
  }

  const afterScheme = trimmed.slice(schemeSeparatorIndex + 3);
  const authorityEnd = afterScheme.search(/[/?#]/);
  const rawAuthority =
    authorityEnd === -1 ? afterScheme : afterScheme.slice(0, authorityEnd);

  if (!rawAuthority || rawAuthority.includes("@") || rawAuthority.includes(":") || rawAuthority.includes("\\")) {
    return {
      ok: false,
      error: "Profile URLs cannot include credentials, custom ports, or lookalike hosts.",
      raw: trimmed,
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      ok: false,
      error: "Enter a valid https://github.com/<handle> profile URL.",
      raw: trimmed,
    };
  }

  if (parsed.protocol !== "https:") {
    return {
      ok: false,
      error: "Profile URLs must use HTTPS (https://github.com/<handle>).",
      raw: trimmed,
    };
  }

  if (parsed.username !== "" || parsed.password !== "" || parsed.port !== "") {
    return {
      ok: false,
      error: "Profile URLs cannot include credentials or custom ports.",
      raw: trimmed,
    };
  }

  if (parsed.hostname.toLowerCase() !== "github.com") {
    return {
      ok: false,
      error: "Only github.com profile URLs are accepted.",
      raw: trimmed,
    };
  }

  const segmentMatch = parsed.pathname.match(/^\/([^/]+)\/?$/);
  if (!segmentMatch) {
    return {
      ok: false,
      error: "Use a GitHub profile URL with a single handle (not a repository or root path).",
      raw: trimmed,
    };
  }

  const segment = segmentMatch[1];
  if (!HANDLE_REGEX.test(segment)) {
    return {
      ok: false,
      error: "The handle in the GitHub URL must be 1–39 letters, digits, or hyphens.",
      raw: trimmed,
    };
  }

  return {
    ok: true,
    handle: segment.toLowerCase(),
    raw: trimmed,
  };
}

/**
 * Validate and normalize both left and right battle inputs together,
 * enforcing field errors and duplicate rejection before upstream lookup.
 */
export function validateBattleInputs(
  leftRaw: string | null | undefined,
  rightRaw: string | null | undefined,
): BattleInputValidationResult {
  const leftRes = normalizeGitHubHandle(leftRaw);
  const rightRes = normalizeGitHubHandle(rightRaw);

  if (!leftRes.ok || !rightRes.ok) {
    const side = !leftRes.ok && !rightRes.ok ? "both" : !leftRes.ok ? "left" : "right";
    const message =
      side === "both"
        ? "Enter two valid GitHub handles or profile URLs."
        : !leftRes.ok
          ? leftRes.error
          : !rightRes.ok
            ? rightRes.error
            : "Enter two valid GitHub handles.";

    return {
      ok: false,
      leftError: leftRes.ok ? undefined : leftRes.error,
      rightError: rightRes.ok ? undefined : rightRes.error,
      error: {
        code: "INVALID_INPUT",
        message,
        side,
      },
    };
  }

  if (leftRes.handle === rightRes.handle) {
    const duplicateMessage = "Choose two different GitHub handles to battle.";
    return {
      ok: false,
      leftError: duplicateMessage,
      rightError: duplicateMessage,
      error: {
        code: "INVALID_INPUT",
        message: duplicateMessage,
        side: "both",
      },
    };
  }

  return {
    ok: true,
    left: leftRes.handle,
    right: rightRes.handle,
    leftRaw: leftRes.raw,
    rightRaw: rightRes.raw,
  };
}

/**
 * Validate URL query parameters for /battle and /api/battle, rejecting
 * missing or duplicated query keys before hitting GitHub.
 */
export function validateBattleSearchParams(
  searchParams: URLSearchParams,
): BattleInputValidationResult {
  const leftValues = searchParams.getAll("left");
  const rightValues = searchParams.getAll("right");

  const leftDuplicateParam = leftValues.length > 1;
  const rightDuplicateParam = rightValues.length > 1;

  if (leftDuplicateParam || rightDuplicateParam) {
    const side =
      leftDuplicateParam && rightDuplicateParam
        ? "both"
        : leftDuplicateParam
          ? "left"
          : "right";
    const message = "Malformed query parameters: provide a single left and right handle.";

    return {
      ok: false,
      leftError: leftDuplicateParam ? message : undefined,
      rightError: rightDuplicateParam ? message : undefined,
      error: {
        code: "INVALID_INPUT",
        message,
        side,
      },
    };
  }

  return validateBattleInputs(leftValues[0] ?? null, rightValues[0] ?? null);
}
