import type { Metadata } from "next";
import { BattleArena } from "@/components/battle-arena";
import { validateBattleSearchParams } from "@/lib/handles";
import { BATTLE_MODE_CONFIGS, parseBattleMode } from "@/lib/scoring";

function toQueryEntries(
  params: { [key: string]: string | string[] | undefined },
): Array<[string, string]> {
  const entries: Array<[string, string]> = [];
  for (const key of ["left", "right", "mode"] as const) {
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

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}): Promise<Metadata> {
  const resolved = await searchParams;
  const queryEntries = toQueryEntries(resolved);
  const urlParams = new URLSearchParams(queryEntries);
  const validation = validateBattleSearchParams(urlParams);
  const modeResult = parseBattleMode(firstParam(resolved.mode));

  if (!validation.ok || !modeResult.ok) {
    return {
      title: "Battle Arena — Allegedly",
      description: "Drop two GitHub handles. Show the receipts.",
    };
  }

  const modeLabel = BATTLE_MODE_CONFIGS[modeResult.mode].label;
  const ogParams = new URLSearchParams({
    left: validation.left,
    right: validation.right,
  });
  if (modeResult.mode !== "standard") {
    ogParams.set("mode", modeResult.mode);
  }
  const ogUrl = `/api/og?${ogParams.toString()}`;
  const title = `@${validation.left} vs @${validation.right} — Allegedly`;
  const description = `5-round GitHub stat battle (${modeLabel}) — Contributions, Streaks, Collaboration, Reach & Account Age.`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "website",
      images: [
        {
          url: ogUrl,
          width: 1200,
          height: 630,
          alt: title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogUrl],
    },
  };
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
