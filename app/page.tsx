import { BattleForm } from "@/components/battle-form";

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
  const resolved = await searchParams;
  const initialLeft = firstParam(resolved.left);
  const initialRight = firstParam(resolved.right);

  return (
    <main>
      <BattleForm initialLeft={initialLeft} initialRight={initialRight} />
    </main>
  );
}
