import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET, POST } from "@/app/api/stats/route";
import {
  getRepoStars,
  getStats,
  incrementStat,
  isStatEvent,
  resetStatsCachesForTests,
} from "@/lib/stats";

describe("stats service", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    resetStatsCachesForTests();
    delete process.env.KV_REST_API_URL;
    delete process.env.KV_REST_API_TOKEN;
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    delete process.env.STATS_NAMESPACE;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.restoreAllMocks();
  });

  it("validates allowed stat events", () => {
    expect(isStatEvent("visit")).toBe(true);
    expect(isStatEvent("battle")).toBe(true);
    expect(isStatEvent("wrap")).toBe(true);
    expect(isStatEvent("other")).toBe(false);
    expect(isStatEvent(null)).toBe(false);
  });

  it("reads Abacus counters and treats 404 keys as 0", async () => {
    const fetchMock = vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      if (url.endsWith("/visits")) {
        return new Response(JSON.stringify({ value: 42 }), { status: 200 });
      }
      if (url.endsWith("/battles")) {
        return new Response(JSON.stringify({ value: 19 }), { status: 200 });
      }
      return new Response(JSON.stringify({ error: "Key not found" }), {
        status: 404,
      });
    }) as unknown as typeof fetch;

    const stats = await getStats({ fetchImpl: fetchMock });
    expect(stats).toEqual({ visits: 42, battles: 19, wraps: 0 });
  });

  it("increments Abacus counter and updates cache", async () => {
    const fetchMock = vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      if (url.includes("/get/") && url.endsWith("/visits")) {
        return new Response(JSON.stringify({ value: 10 }), { status: 200 });
      }
      if (url.includes("/get/") && url.endsWith("/battles")) {
        return new Response(JSON.stringify({ value: 5 }), { status: 200 });
      }
      if (url.includes("/get/") && url.endsWith("/wraps")) {
        return new Response(JSON.stringify({ value: 3 }), { status: 200 });
      }
      if (url.includes("/hit/") && url.endsWith("/battles")) {
        return new Response(JSON.stringify({ value: 6 }), { status: 200 });
      }
      return new Response("{}", { status: 404 });
    }) as unknown as typeof fetch;

    const updated = await incrementStat("battle", { fetchImpl: fetchMock });
    expect(updated).toEqual({ visits: 10, battles: 6, wraps: 3 });

    const cached = await getStats({ fetchImpl: fetchMock });
    expect(cached).toEqual({ visits: 10, battles: 6, wraps: 3 });
  });

  it("uses Redis REST backend when KV env vars are configured", async () => {
    process.env.KV_REST_API_URL = "https://redis.example.com";
    process.env.KV_REST_API_TOKEN = "secret-token";
    process.env.STATS_NAMESPACE = "allegedly-test";

    const fetchMock = vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      if (url.includes("/mget/")) {
        return new Response(JSON.stringify({ result: [100, 50, null] }), {
          status: 200,
        });
      }
      if (url.includes("/incr/")) {
        return new Response(JSON.stringify({ result: 1 }), { status: 200 });
      }
      return new Response("{}", { status: 404 });
    }) as unknown as typeof fetch;

    const initial = await getStats({ fetchImpl: fetchMock });
    expect(initial).toEqual({ visits: 100, battles: 50, wraps: 0 });

    const bumped = await incrementStat("wrap", { fetchImpl: fetchMock });
    expect(bumped).toEqual({ visits: 100, battles: 50, wraps: 1 });
  });

  it("fetches GitHub repo stars and handles errors gracefully", async () => {
    const okFetch = vi.fn(async () => {
      return new Response(JSON.stringify({ stargazers_count: 87 }), {
        status: 200,
      });
    }) as unknown as typeof fetch;

    expect(await getRepoStars({ fetchImpl: okFetch })).toBe(87);

    resetStatsCachesForTests();
    const failFetch = vi.fn(async () => {
      throw new Error("network down");
    }) as unknown as typeof fetch;

    expect(await getRepoStars({ fetchImpl: failFetch })).toBeNull();
  });

  it("validates POST /api/stats payloads and returns 200 on GET", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: string | URL | Request) => {
        const url = String(input);
        if (url.includes("api.github.com")) {
          return new Response(JSON.stringify({ stargazers_count: 12 }), {
            status: 200,
          });
        }
        if (url.includes("/hit/")) {
          return new Response(JSON.stringify({ value: 8 }), { status: 200 });
        }
        return new Response(JSON.stringify({ value: 7 }), { status: 200 });
      }),
    );

    const badRes = await POST(
      new Request("http://localhost/api/stats", {
        method: "POST",
        body: JSON.stringify({ event: "bogus" }),
      }),
    );
    expect(badRes.status).toBe(400);

    const okGet = await GET();
    expect(okGet.status).toBe(200);
    expect(await okGet.json()).toEqual({
      visits: 7,
      battles: 7,
      wraps: 7,
      stars: 12,
    });

    const okPost = await POST(
      new Request("http://localhost/api/stats", {
        method: "POST",
        body: JSON.stringify({ event: "wrap" }),
      }),
    );
    expect(okPost.status).toBe(200);
    expect(await okPost.json()).toEqual({
      visits: 7,
      battles: 7,
      wraps: 8,
    });
  });
});
