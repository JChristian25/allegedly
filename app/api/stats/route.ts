import { NextResponse } from "next/server";
import { getStatsSnapshot, incrementStat, isStatEvent } from "@/lib/stats";

export const dynamic = "force-dynamic";

export async function GET() {
  const snapshot = await getStatsSnapshot();
  return NextResponse.json(snapshot, {
    status: 200,
    headers: { "Cache-Control": "no-store" },
  });
}

export async function POST(request: Request) {
  let body: unknown = null;
  try {
    body = await request.json();
  } catch {
    body = null;
  }

  const event =
    body && typeof body === "object" && "event" in body
      ? (body as { event?: unknown }).event
      : null;

  if (!isStatEvent(event)) {
    return NextResponse.json(
      { error: "Invalid stat event. Expected visit, battle, or wrap." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const updated = await incrementStat(event);
  return NextResponse.json(updated, {
    status: 200,
    headers: { "Cache-Control": "no-store" },
  });
}
