import { describe, expect, it } from "vitest";
import { GET as battleRouteGET } from "@/app/api/battle/route";
import { executeBattleRequest } from "@/lib/battle-service";
import {
  SAMPLE_ALICE_RAW,
  SAMPLE_BOB_RAW,
  buildGraphQLUserNode,
} from "@/lib/fixtures";
import {
  BATTLE_GRAPHQL_QUERY,
  GITHUB_GRAPHQL_ENDPOINT,
  fetchGitHubBattleProfiles,
} from "@/lib/github";

const FIXED_NOW = new Date("2026-11-30T12:00:00.000Z");

describe("GitHub GraphQL adapter & battle service", () => {
  it("sends one GraphQL request with shared 90-day and 1-year timestamps and populates telemetry & languages", async () => {
    let callCount = 0;
    let capturedUrl = "";
    let capturedInit: RequestInit | undefined;

    const mockFetch: typeof fetch = async (input, init) => {
      callCount += 1;
      capturedUrl = String(input);
      capturedInit = init;
      return new Response(
        JSON.stringify({
          data: {
            left: buildGraphQLUserNode({ ...SAMPLE_ALICE_RAW, login: "Alice" }),
            right: buildGraphQLUserNode({ ...SAMPLE_BOB_RAW, login: "Bob" }),
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    };

    const result = await executeBattleRequest(
      new URLSearchParams("left=@Alice&right=https://github.com/Bob/"),
      { token: "ghp_test_token_123", fetchFn: mockFetch, now: FIXED_NOW },
    );

    expect(callCount).toBe(1);
    expect(capturedUrl).toBe(GITHUB_GRAPHQL_ENDPOINT);
    expect(capturedInit?.method).toBe("POST");

    const parsedBody = JSON.parse(String(capturedInit?.body)) as {
      query: string;
      variables: {
        left: string;
        right: string;
        from: string;
        yearFrom: string;
        to: string;
      };
    };

    expect(parsedBody.query).toBe(BATTLE_GRAPHQL_QUERY);
    expect(parsedBody.variables).toEqual({
      left: "alice",
      right: "bob",
      from: "2026-09-01T12:00:00.000Z",
      yearFrom: "2025-12-01T12:00:00.000Z",
      to: "2026-11-30T12:00:00.000Z",
    });

    expect(result.status).toBe(200);
    expect(result.cacheControl).toBe("public, max-age=0, s-maxage=300");
    if (result.status === 200) {
      expect(result.body.fighters.left.login).toBe("Alice");
      expect(result.body.fighters.right.login).toBe("Bob");
      expect(result.body.fighters.left.telemetry).toMatchObject({
        followers: 412,
        publicRepos: 24,
        allTimePullRequests: 48,
        allTimeIssues: 22,
        yearlyContributions: SAMPLE_ALICE_RAW.telemetry?.yearlyContributions,
      });
      expect(result.body.fighters.left.telemetry?.languages[0]?.name).toBe("TypeScript");
      expect(result.body.fighters.left.telemetry?.accountAge.joinedYear).toBe(2019);
      expect(result.body.fighters.left.telemetry?.weeks.length).toBeGreaterThan(50);
      expect(result.body.winner).toBe("left");
    }
  });

  it("enriches profile contributions from .contribs when higher (including private activity) and falls back cleanly on errors", async () => {
    const graphqlFetch: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          data: {
            left: buildGraphQLUserNode({
              ...SAMPLE_ALICE_RAW,
              login: "JChristian25",
            }),
            right: buildGraphQLUserNode({
              ...SAMPLE_BOB_RAW,
              login: "bob",
            }),
          },
        }),
        { status: 200 },
      );

    const contribsFetch: typeof fetch = async (input) => {
      const url = String(input);
      if (url.includes("JChristian25.contribs")) {
        return new Response(
          JSON.stringify({
            schema: "v2",
            total_contributions: 861,
            private_contributions_included: true,
            weeks: [
              {
                index: 0,
                first_day: "2026-11-29",
                contribution_days: [
                  { weekday: 0, count: 400, level: 4 },
                  { weekday: 1, count: 461, level: 4 },
                ],
              },
            ],
          }),
          { status: 200 },
        );
      }
      return new Response("upstream error", { status: 500 });
    };

    const result = await executeBattleRequest(
      new URLSearchParams("left=JChristian25&right=bob"),
      {
        token: "ghp_test",
        fetchFn: graphqlFetch,
        contribsFetchFn: contribsFetch,
        now: FIXED_NOW,
      },
    );

    expect(result.status).toBe(200);
    if (result.status === 200) {
      expect(result.body.fighters.left.metrics.yearlyContributions).toBe(861);
      expect(result.body.fighters.left.telemetry?.includesPrivateContributions).toBe(true);
      expect(result.body.fighters.right.metrics.yearlyContributions).toBe(
        SAMPLE_BOB_RAW.metrics.yearlyContributions,
      );
    }
  });

  it("handles valid profiles with zero activity and zero repos as a 0.0 draw", async () => {
    const zeroLeft = {
      ...SAMPLE_ALICE_RAW,
      metrics: {
        yearlyContributions: 0,
        commits90d: 0,
        restrictedContributions90d: 0,
        longestStreakDays: 0,
        currentStreakDays: 0,
        activeDays: 0,
        allTimePullRequests: 0,
        pullRequests90d: 0,
        reviews90d: 0,
        allTimeIssues: 0,
        stars: 0,
        publicRepos: 0,
        followers: 0,
        contributedTo: 0,
        accountAgeDays: 0,
      },
      repositories: [],
      telemetry: {
        ...SAMPLE_ALICE_RAW.telemetry!,
        createdAt: FIXED_NOW.toISOString(),
        followers: 0,
        publicRepos: 0,
        allTimePullRequests: 0,
        allTimeIssues: 0,
        yearlyContributions: 0,
        languages: [],
        weeks: [],
      },
    };
    const zeroRight = {
      ...zeroLeft,
      id: "id-bob",
      login: "bob",
    };

    const mockFetch: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          data: {
            left: buildGraphQLUserNode(zeroLeft),
            right: buildGraphQLUserNode(zeroRight),
          },
        }),
        { status: 200 },
      );

    const result = await executeBattleRequest(
      new URLSearchParams("left=alice&right=bob"),
      { token: "ghp_test", fetchFn: mockFetch, now: FIXED_NOW },
    );

    expect(result.status).toBe(200);
    if (result.status === 200) {
      expect(result.body.winner).toBe("draw");
      expect(result.body.fighters.left.points.total).toBe(0);
      expect(result.body.fighters.right.points.total).toBe(0);
    }
  });

  it("rejects duplicate resolved GitHub user IDs as 400 INVALID_INPUT", async () => {
    const mockFetch: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          data: {
            left: buildGraphQLUserNode({ ...SAMPLE_ALICE_RAW, id: "SAME_USER_ID" }),
            right: buildGraphQLUserNode({ ...SAMPLE_BOB_RAW, id: "SAME_USER_ID" }),
          },
        }),
        { status: 200 },
      );

    const result = await executeBattleRequest(
      new URLSearchParams("left=alice&right=alice-old-handle"),
      { token: "ghp_test", fetchFn: mockFetch, now: FIXED_NOW },
    );

    expect(result.status).toBe(400);
    expect(result.cacheControl).toBe("no-store");
    expect(result.body).toMatchObject({
      code: "INVALID_INPUT",
      side: "both",
    });
  });

  it("maps left, right, and both NOT_FOUND GraphQL errors to 404 PROFILE_NOT_FOUND", async () => {
    const cases: Array<{
      side: "left" | "right" | "both";
      payload: unknown;
    }> = [
      {
        side: "left",
        payload: {
          data: { left: null, right: buildGraphQLUserNode(SAMPLE_BOB_RAW) },
          errors: [{ type: "NOT_FOUND", path: ["left"], message: "Could not resolve to a User" }],
        },
      },
      {
        side: "right",
        payload: {
          data: { left: buildGraphQLUserNode(SAMPLE_ALICE_RAW), right: null },
          errors: [{ type: "NOT_FOUND", path: ["right"], message: "Could not resolve to a User" }],
        },
      },
      {
        side: "both",
        payload: {
          data: { left: null, right: null },
          errors: [
            { type: "NOT_FOUND", path: ["left"], message: "Could not resolve left" },
            { type: "NOT_FOUND", path: ["right"], message: "Could not resolve right" },
          ],
        },
      },
    ];

    for (const testCase of cases) {
      const mockFetch: typeof fetch = async () =>
        new Response(JSON.stringify(testCase.payload), { status: 200 });

      const result = await executeBattleRequest(
        new URLSearchParams("left=alice&right=bob"),
        { token: "ghp_test", fetchFn: mockFetch, now: FIXED_NOW },
      );

      expect(result.status).toBe(404);
      expect(result.cacheControl).toBe("no-store");
      expect(result.body).toMatchObject({
        code: "PROFILE_NOT_FOUND",
        side: testCase.side,
      });
    }
  });

  it("detects HTTP 429 and GraphQL 200 RATE_LIMITED responses with retry timing", async () => {
    const http429Fetch: typeof fetch = async () =>
      new Response(JSON.stringify({ message: "API rate limit exceeded" }), {
        status: 429,
        headers: { "Retry-After": "45" },
      });

    const http429Result = await executeBattleRequest(
      new URLSearchParams("left=alice&right=bob"),
      { token: "ghp_test", fetchFn: http429Fetch, now: FIXED_NOW },
    );
    expect(http429Result.status).toBe(429);
    expect(http429Result.cacheControl).toBe("no-store");
    expect(http429Result.body).toMatchObject({
      code: "RATE_LIMITED",
      retryAfterSeconds: 45,
    });

    const resetEpoch = Math.floor(FIXED_NOW.getTime() / 1000) + 120;
    const graphql200Fetch: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          data: null,
          errors: [{ type: "RATE_LIMITED", message: "API rate limit exceeded" }],
        }),
        {
          status: 200,
          headers: {
            "x-ratelimit-remaining": "0",
            "x-ratelimit-reset": String(resetEpoch),
          },
        },
      );

    const graphql200Result = await executeBattleRequest(
      new URLSearchParams("left=alice&right=bob"),
      { token: "ghp_test", fetchFn: graphql200Fetch, now: FIXED_NOW },
    );
    expect(graphql200Result.status).toBe(429);
    expect(graphql200Result.cacheControl).toBe("no-store");
    expect(graphql200Result.body).toMatchObject({
      code: "RATE_LIMITED",
      retryAfterSeconds: 120,
    });
  });

  it("returns 503 NOT_CONFIGURED without calling fetch when token is missing", async () => {
    let fetchCalled = false;
    const mockFetch: typeof fetch = async () => {
      fetchCalled = true;
      return new Response("{}", { status: 200 });
    };

    const result = await executeBattleRequest(
      new URLSearchParams("left=alice&right=bob"),
      { token: "", fetchFn: mockFetch, now: FIXED_NOW },
    );

    expect(fetchCalled).toBe(false);
    expect(result.status).toBe(503);
    expect(result.cacheControl).toBe("no-store");
    expect(result.body).toMatchObject({ code: "NOT_CONFIGURED" });
  });

  it("returns 502 GITHUB_UNAVAILABLE on timeouts, upstream 500s, and partial GraphQL data", async () => {
    const timeoutFetch: typeof fetch = (_input, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          const err = new Error("The operation was aborted");
          err.name = "AbortError";
          reject(err);
        });
      });

    const timeoutRes = await fetchGitHubBattleProfiles({
      left: "alice",
      right: "bob",
      token: "secret-token-should-not-leak",
      fetchFn: timeoutFetch,
      timeoutMs: 10,
      now: FIXED_NOW,
    });
    expect(timeoutRes.ok).toBe(false);
    if (!timeoutRes.ok) {
      expect(timeoutRes.status).toBe(502);
      expect(timeoutRes.error.code).toBe("GITHUB_UNAVAILABLE");
      expect(JSON.stringify(timeoutRes.error)).not.toContain("secret-token-should-not-leak");
    }

    const serverErrFetch: typeof fetch = async () =>
      new Response("RAW_UPSTREAM_INTERNAL_STACK_TRACE", { status: 500 });
    const serverErrRes = await executeBattleRequest(
      new URLSearchParams("left=alice&right=bob"),
      { token: "secret-token-should-not-leak", fetchFn: serverErrFetch, now: FIXED_NOW },
    );
    expect(serverErrRes.status).toBe(502);
    expect(serverErrRes.cacheControl).toBe("no-store");
    expect(JSON.stringify(serverErrRes.body)).not.toContain("RAW_UPSTREAM_INTERNAL_STACK_TRACE");
    expect(JSON.stringify(serverErrRes.body)).not.toContain("secret-token-should-not-leak");

    const partialPayloads = [
      {
        data: {
          left: { ...buildGraphQLUserNode(SAMPLE_ALICE_RAW), contributionsCollection: null },
          right: buildGraphQLUserNode(SAMPLE_BOB_RAW),
        },
      },
      {
        data: {
          left: {
            ...buildGraphQLUserNode(SAMPLE_ALICE_RAW),
            contributionsCollection: {
              totalCommitContributions: 10,
              totalPullRequestContributions: 2,
            },
          },
          right: buildGraphQLUserNode(SAMPLE_BOB_RAW),
        },
      },
      {
        data: {
          left: buildGraphQLUserNode(SAMPLE_ALICE_RAW),
          right: { ...buildGraphQLUserNode(SAMPLE_BOB_RAW), repositories: null },
        },
      },
      {
        data: {
          left: { ...buildGraphQLUserNode(SAMPLE_ALICE_RAW), yearlyContributions: null },
          right: buildGraphQLUserNode(SAMPLE_BOB_RAW),
        },
      },
      {
        data: {
          left: buildGraphQLUserNode(SAMPLE_ALICE_RAW),
          right: { ...buildGraphQLUserNode(SAMPLE_BOB_RAW), followers: null },
        },
      },
      {
        data: {
          left: buildGraphQLUserNode(SAMPLE_ALICE_RAW),
          right: buildGraphQLUserNode(SAMPLE_BOB_RAW),
        },
        errors: [{ type: "INTERNAL", message: "Upstream partial failure" }],
      },
    ];

    for (const payload of partialPayloads) {
      const partialFetch: typeof fetch = async () =>
        new Response(JSON.stringify(payload), { status: 200 });
      const partialRes = await executeBattleRequest(
        new URLSearchParams("left=alice&right=bob"),
        { token: "ghp_test", fetchFn: partialFetch, now: FIXED_NOW },
      );
      expect(partialRes.status).toBe(502);
      expect(partialRes.cacheControl).toBe("no-store");
      expect(partialRes.body).toMatchObject({ code: "GITHUB_UNAVAILABLE" });
    }
  });
});

describe("GET /api/battle route handler", () => {
  it("returns 400 with Cache-Control: no-store for invalid or duplicate params", async () => {
    const req = new Request("http://localhost:3000/api/battle?left=alice&right=ALICE");
    const res = await battleRouteGET(req);

    expect(res.status).toBe(400);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const json = (await res.json()) as { code: string; side?: string };
    expect(json.code).toBe("INVALID_INPUT");
    expect(json.side).toBe("both");
  });

  it("returns 400 for repeated query parameters", async () => {
    const req = new Request(
      "http://localhost:3000/api/battle?left=alice&left=bob&right=carol",
    );
    const res = await battleRouteGET(req);

    expect(res.status).toBe(400);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const json = (await res.json()) as { code: string; side?: string };
    expect(json.code).toBe("INVALID_INPUT");
    expect(json.side).toBe("left");
  });
});
