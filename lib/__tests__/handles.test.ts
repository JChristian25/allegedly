import { describe, expect, it } from "vitest";
import {
  normalizeGitHubHandle,
  validateBattleInputs,
  validateBattleSearchParams,
} from "@/lib/handles";

describe("normalizeGitHubHandle", () => {
  it("normalizes bare handles, @handles, and HTTPS github.com URLs identically", () => {
    const variants = [
      "alice",
      "  Alice  ",
      "@alice",
      "  @AlIcE ",
      "https://github.com/alice",
      "https://github.com/Alice/",
      "https://GITHUB.COM/alice?tab=repositories",
      "https://github.com/alice/#overview",
      "https://github.com/alice?tab=stars#pinned",
    ];

    for (const variant of variants) {
      const result = normalizeGitHubHandle(variant);
      expect(result).toMatchObject({ ok: true, handle: "alice" });
    }
  });

  it("accepts valid boundary handle lengths (1 and 39 chars) and internal hyphens", () => {
    expect(normalizeGitHubHandle("a")).toMatchObject({ ok: true, handle: "a" });
    expect(normalizeGitHubHandle("a-b-1")).toMatchObject({ ok: true, handle: "a-b-1" });
    const maxLen = "a" + "b".repeat(37) + "9";
    expect(maxLen).toHaveLength(39);
    expect(normalizeGitHubHandle(maxLen)).toMatchObject({
      ok: true,
      handle: maxLen,
    });
  });

  it("rejects HTTP, credentials, custom ports, lookalike hosts, and repo paths", () => {
    const invalidInputs = [
      "",
      "   ",
      null,
      undefined,
      "@@alice",
      "-alice",
      "alice-",
      "a".repeat(40),
      "alice_bob",
      "github.com/alice",
      "http://github.com/alice",
      "ftp://github.com/alice",
      "https://user:pass@github.com/alice",
      "https://@github.com/alice",
      "https://github.com:8443/alice",
      "https://github.com:443/alice",
      "https://www.github.com/alice",
      "https://gist.github.com/alice",
      "https://github.com.evil.com/alice",
      "https://evilgithub.com/alice",
      "https://github.com/",
      "https://github.com/alice/repo",
      "https://github.com//alice",
      "https://github.com/alice//",
      "https://github.com/alice%2Frepo",
      "https://github.com/@alice",
      "https://github.com\\@evil.com/alice",
    ];

    for (const input of invalidInputs) {
      const result = normalizeGitHubHandle(input);
      expect(result.ok, `Expected rejection for ${String(input)}`).toBe(false);
    }
  });
});

describe("validateBattleInputs", () => {
  it("flags individual and combined invalid sides", () => {
    const leftBad = validateBattleInputs("bad/handle", "bob");
    expect(leftBad.ok).toBe(false);
    if (!leftBad.ok) {
      expect(leftBad.error.code).toBe("INVALID_INPUT");
      expect(leftBad.error.side).toBe("left");
      expect(leftBad.leftError).toBeTruthy();
      expect(leftBad.rightError).toBeUndefined();
    }

    const rightBad = validateBattleInputs("alice", "https://github.com/bob/repo");
    expect(rightBad.ok).toBe(false);
    if (!rightBad.ok) {
      expect(rightBad.error.side).toBe("right");
      expect(rightBad.leftError).toBeUndefined();
      expect(rightBad.rightError).toBeTruthy();
    }

    const bothBad = validateBattleInputs("", "http://github.com/bob");
    expect(bothBad.ok).toBe(false);
    if (!bothBad.ok) {
      expect(bothBad.error.side).toBe("both");
      expect(bothBad.leftError).toBeTruthy();
      expect(bothBad.rightError).toBeTruthy();
    }
  });

  it("rejects case-insensitive and URL/handle duplicates before GitHub lookup", () => {
    const dup = validateBattleInputs("@Alice", "https://github.com/alice/");
    expect(dup.ok).toBe(false);
    if (!dup.ok) {
      expect(dup.error.code).toBe("INVALID_INPUT");
      expect(dup.error.side).toBe("both");
      expect(dup.leftError).toBeTruthy();
      expect(dup.rightError).toBeTruthy();
    }
  });
});

describe("validateBattleSearchParams", () => {
  it("rejects missing and repeated query parameters", () => {
    const missing = validateBattleSearchParams(new URLSearchParams("left=alice"));
    expect(missing.ok).toBe(false);
    if (!missing.ok) {
      expect(missing.error.code).toBe("INVALID_INPUT");
      expect(missing.error.side).toBe("right");
    }

    const repeatedLeft = validateBattleSearchParams(
      new URLSearchParams("left=alice&left=bob&right=carol"),
    );
    expect(repeatedLeft.ok).toBe(false);
    if (!repeatedLeft.ok) {
      expect(repeatedLeft.error.code).toBe("INVALID_INPUT");
      expect(repeatedLeft.error.side).toBe("left");
    }

    const repeatedBoth = validateBattleSearchParams(
      new URLSearchParams("left=a&left=b&right=c&right=d"),
    );
    expect(repeatedBoth.ok).toBe(false);
    if (!repeatedBoth.ok) {
      expect(repeatedBoth.error.side).toBe("both");
    }
  });
});
