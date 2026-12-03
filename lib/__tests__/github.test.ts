import { describe, expect, it } from "vitest";
import { GET as battleRouteGET } from "@/app/api/battle/route";
import { executeBattleRequest } from "@/lib/battle-service";
import {
  SAMPLE_ALICE_RAW,
  SAMPLE_BOB_RAW,
  buildGraphQLUserNode,
} from "@/lib/fixtures";
import {
  FIGHTER_ACTIVITY_QUERY,
  FIGHTER_REPOS_QUERY,
  GITHUB_GRAPHQL_ENDPOINT,
  fetchGitHubBattleProfiles,
} from "@/lib/github";

const FIXED_NOW = new Date("2026-11-30T12:00:00.000Z");

function parseGraphQLBody(init?: RequestInit): {
  query: string;
  variables: Record<string, string>;
} {
  return JSON.parse(String(init?.body)) as {
    query: string;
    variables: Record<string, string>;
  };
}

function pickActivityFields(node: ReturnType<typeof buildGraphQLUserNode>) {
  return {
    id: node.id,
    login: node.login,
    name: node.name,
    avatarUrl: node.avatarUrl,
    url: node.url,
    createdAt: node.createdAt,
    followers: node.followers,
    contributionsCollection: node.contributionsCollection,
    yearlyContributions: node.yearlyContributions,
  };
}

function pickReposFields(node: ReturnType<typeof buildGraphQLUserNode>) {
  return {
    id: node.id,
    pullRequests: node.pullRequests,
    issues: node.issues,
    repositories: node.repositories,
  };
}

function createSplitGraphQLFetch(
  nodesByLogin: Record<string, unknown | ((query: string) => Response)>,
): typeof fetch {
  return async (_input, init) => {
    const parsed = parseGraphQLBody(init);
    const login = parsed.variables.login?.toLowerCase() ?? "";
    const entry = nodesByLogin[login];

    if (typeof entry === "function") {
      return entry(parsed.query);
    }

    return new Response(
      JSON.stringify({ data: { user: entry ?? null } }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  };
}

describe("GitHub GraphQL adapter & battle service", () => {
  it("sends four parallel GraphQL requests with shared 90-day and 1-year timestamps and populates telemetry & languages", async () => {
    const capturedRequests: Array<{
      url: string;
      method: string | undefined;
      query: string;
      variables: Record<string, string>;
    }> = [];

    const aliceNode = buildGraphQLUserNode({ ...SAMPLE_ALICE_RAW, login: "Alice" });
    const bobNode = buildGraphQLUserNode({ ...SAMPLE_BOB_RAW, login: "Bob" });

    const mockFetch: typeof fetch = async (input, init) => {
      const parsedBody = parseGraphQLBody(init);
      capturedRequests.push({
        url: String(input),
        method: init?.method,
        query: parsedBody.query,
        variables: parsedBody.variables,
      });

      const node =
        parsedBody.variables.login === "alice" ? aliceNode : bobNode;
      const userPayload =
        parsedBody.query === FIGHTER_ACTIVITY_QUERY
          ? pickActivityFields(node)
          : pickReposFields(node);

      return new Response(
        JSON.stringify({ data: { user: userPayload } }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    };

    const result = await executeBattleRequest(
      new URLSearchParams("left=@Alice&right=https://github.com/Bob/"),
      { token: "ghp_test_token_123", fetchFn: mockFetch, now: FIXED_NOW },
    );

    expect(FIGHTER_ACTIVITY_QUERY).not.toContain("repositoriesContributedTo");
    expect(FIGHTER_REPOS_QUERY).not.toContain("repositoriesContributedTo");
    expect(capturedRequests).toHaveLength(4);
    for (const req of capturedRequests) {
      expect(req.url).toBe(GITHUB_GRAPHQL_ENDPOINT);
      expect(req.method).toBe("POST");
    }

    const expectedActivityVars = (login: string) => ({
      login,
      from: "2026-09-01T12:00:00.000Z",
      yearFrom: "2025-12-01T12:00:00.000Z",
      to: "2026-11-30T12:00:00.000Z",
    });

    expect(capturedRequests.map((req) => [req.query, req.variables])).toEqual([
      [FIGHTER_ACTIVITY_QUERY, expectedActivityVars("alice")],
      [FIGHTER_REPOS_QUERY, { login: "alice" }],
      [FIGHTER_ACTIVITY_QUERY, expectedActivityVars("bob")],
      [FIGHTER_REPOS_QUERY, { login: "bob" }],
    ]);

    expect(result.status).toBe(200);
    expect(result.cacheControl).toBe(
      "public, max-age=0, s-maxage=300, stale-while-revalidate=600",
    );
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
    const graphqlFetch = createSplitGraphQLFetch({
      jchristian25: buildGraphQLUserNode({
        ...SAMPLE_ALICE_RAW,
        login: "JChristian25",
      }),
      bob: buildGraphQLUserNode({
        ...SAMPLE_BOB_RAW,
        login: "bob",
      }),
    });

    const contribsFetch: typeof fetch = async (input) => {
      const url = String(input);
      if (url.toLowerCase().includes("jchristian25.contribs")) {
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

    const mockFetch = createSplitGraphQLFetch({
      alice: buildGraphQLUserNode(zeroLeft),
      bob: buildGraphQLUserNode(zeroRight),
    });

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
    const mockFetch = createSplitGraphQLFetch({
      alice: buildGraphQLUserNode({ ...SAMPLE_ALICE_RAW, id: "SAME_USER_ID" }),
      "alice-old-handle": buildGraphQLUserNode({ ...SAMPLE_BOB_RAW, id: "SAME_USER_ID" }),
    });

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
      missingLogins: string[];
    }> = [
      { side: "left", missingLogins: ["alice"] },
      { side: "right", missingLogins: ["bob"] },
      { side: "both", missingLogins: ["alice", "bob"] },
    ];

    for (const testCase of cases) {
      const mockFetch = createSplitGraphQLFetch({
        alice: testCase.missingLogins.includes("alice")
          ? () =>
              new Response(
                JSON.stringify({
                  data: { user: null },
                  errors: [
                    {
                      type: "NOT_FOUND",
                      path: ["user"],
                      message: "Could not resolve to a User",
                    },
                  ],
                }),
                { status: 200 },
              )
          : buildGraphQLUserNode(SAMPLE_ALICE_RAW),
        bob: testCase.missingLogins.includes("bob")
          ? () =>
              new Response(
                JSON.stringify({
                  data: { user: null },
                  errors: [
                    {
                      type: "NOT_FOUND",
                      path: ["user"],
                      message: "Could not resolve to a User",
                    },
                  ],
                }),
                { status: 200 },
              )
          : buildGraphQLUserNode(SAMPLE_BOB_RAW),
      });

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

    const aliceValid = buildGraphQLUserNode(SAMPLE_ALICE_RAW);
    const bobValid = buildGraphQLUserNode(SAMPLE_BOB_RAW);

    const partialFetchers: Array<typeof fetch> = [
      createSplitGraphQLFetch({
        alice: { ...aliceValid, contributionsCollection: null },
        bob: bobValid,
      }),
      createSplitGraphQLFetch({
        alice: {
          ...aliceValid,
          contributionsCollection: {
            totalCommitContributions: 10,
            totalPullRequestContributions: 2,
          },
        },
        bob: bobValid,
      }),
      createSplitGraphQLFetch({
        alice: aliceValid,
        bob: { ...bobValid, repositories: null },
      }),
      createSplitGraphQLFetch({
        alice: { ...aliceValid, yearlyContributions: null },
        bob: bobValid,
      }),
      createSplitGraphQLFetch({
        alice: aliceValid,
        bob: { ...bobValid, followers: null },
      }),
      createSplitGraphQLFetch({
        alice: () =>
          new Response(
            JSON.stringify({
              data: { user: aliceValid },
              errors: [{ type: "INTERNAL", message: "Upstream partial failure" }],
            }),
            { status: 200 },
          ),
        bob: bobValid,
      }),
      createSplitGraphQLFetch({
        alice: (query: string) =>
          new Response(
            JSON.stringify({
              data: {
                user:
                  query === FIGHTER_ACTIVITY_QUERY
                    ? pickActivityFields(aliceValid)
                    : { ...pickReposFields(aliceValid), id: "DIFFERENT_USER_ID" },
              },
            }),
            { status: 200 },
          ),
        bob: bobValid,
      }),
    ];

    for (const partialFetch of partialFetchers) {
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

  it("supports valid mode query parameters and rejects invalid mode values", async () => {
    const invalidReq = new Request(
      "http://localhost:3000/api/battle?left=alice&right=bob&mode=turbo",
    );
    const invalidRes = await battleRouteGET(invalidReq);
    expect(invalidRes.status).toBe(400);
    expect(invalidRes.headers.get("cache-control")).toBe("no-store");

    const mockFetch = createSplitGraphQLFetch({
      alice: buildGraphQLUserNode(SAMPLE_ALICE_RAW),
      bob: buildGraphQLUserNode(SAMPLE_BOB_RAW),
    });

    const grindRes = await executeBattleRequest(
      new URLSearchParams("left=alice&right=bob&mode=grind"),
      { token: "ghp_test", fetchFn: mockFetch, now: FIXED_NOW },
    );
    expect(grindRes.status).toBe(200);
    if (grindRes.status === 200) {
      expect(grindRes.body.mode).toBe("grind");
      expect(grindRes.body.fighters.left.archetype.title).toBeTruthy();
    }
  });
});
