import { BattleArena } from "@/components/battle-arena";

function toQueryEntries(
  params: { [key: string]: string | string[] | undefined },
): Array<[string, string]> {
  const entries: Array<[string, string]> = [];
  for (const key of ["left", "right"] as const) {
    const val = params[key];
    if (typeof val === "string") {
      entries.push([key, val]);
    } else if (Array.isArray(val)) {
      for (const item of val) {
        entries.push([key, item]);
      }
    }
  }
  return entries;
}

function firstParam(value: string | string[] | undefined): string {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value[0] ?? "";
  return "";
}

export default async function BattlePage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const resolved = await searchParams;
  const queryEntries = toQueryEntries(resolved);
  const rawLeft = firstParam(resolved.left);
  const rawRight = firstParam(resolved.right);

  return (
    <main>
      <BattleArena
        queryEntries={queryEntries}
        rawLeft={rawLeft}
        rawRight={rawRight}
      />
    </main>
  );
}
