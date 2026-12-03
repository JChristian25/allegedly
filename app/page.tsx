import { BattleForm } from "@/components/battle-form";
import { parseBattleMode } from "@/lib/scoring";
import { getStatsSnapshot } from "@/lib/stats";

function firstParam(value: string | string[] | undefined): string {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value[0] ?? "";
  return "";
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const [resolved, snapshot] = await Promise.all([
    searchParams,
    getStatsSnapshot(),
  ]);
  const initialLeft = firstParam(resolved.left);
  const initialRight = firstParam(resolved.right);
  const parsedMode = parseBattleMode(firstParam(resolved.mode));
  const initialMode = parsedMode.ok ? parsedMode.mode : "standard";

  return (
    <main>
      <BattleForm
        initialLeft={initialLeft}
        initialRight={initialRight}
        initialMode={initialMode}
        initialStats={{
          visits: snapshot.visits,
          battles: snapshot.battles,
          wraps: snapshot.wraps,
        }}
        initialStars={snapshot.stars}
      />
    </main>
  );
}
