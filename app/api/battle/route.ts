import { NextResponse } from "next/server";
import { executeBattleRequest } from "@/lib/battle-service";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const result = await executeBattleRequest(url.searchParams);

  const headers = new Headers({
    "Cache-Control": result.cacheControl,
  });

  if (result.retryAfterSeconds !== undefined) {
    headers.set("Retry-After", String(result.retryAfterSeconds));
  }

  return NextResponse.json(result.body, {
    status: result.status,
    headers,
  });
}
