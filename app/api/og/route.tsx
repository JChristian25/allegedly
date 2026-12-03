import { ImageResponse } from "next/og";
import { BATTLE_SUCCESS_CACHE_CONTROL, executeBattleRequest } from "@/lib/battle-service";
import { BATTLE_MODE_CONFIGS, formatTenths } from "@/lib/scoring";

export const dynamic = "force-dynamic";

function fallbackOgImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#0b0d14",
          backgroundImage:
            "radial-gradient(circle at 25% 25%, rgba(163, 230, 53, 0.16), transparent 50%), radial-gradient(circle at 75% 25%, rgba(251, 146, 60, 0.16), transparent 50%)",
          color: "#eef0f5",
          fontFamily: "sans-serif",
          gap: "18px",
        }}
      >
        <div
          style={{
            display: "flex",
            fontSize: 78,
            fontWeight: 700,
            letterSpacing: "0.06em",
          }}
        >
          ALLEGEDLY
        </div>
        <div style={{ display: "flex", fontSize: 30, color: "#949cb0" }}>
          Drop two handles, show the receipts
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      headers: {
        "Cache-Control": "no-store",
      },
    },
  );
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const result = await executeBattleRequest(url.searchParams);

  if (result.status !== 200) {
    return fallbackOgImage();
  }

  const data = result.body;
  const { left, right } = data.fighters;
  const modeLabel = BATTLE_MODE_CONFIGS[data.mode].label;

  const verdictLabel =
    data.winner === "draw"
      ? "Double K.O. · Draw"
      : `@${data.winner === "left" ? left.login : right.login} wins (+${formatTenths(data.verdict.margin)})`;

  const verdictBorderColor =
    data.winner === "left"
      ? "rgba(163, 230, 53, 0.55)"
      : data.winner === "right"
        ? "rgba(251, 146, 60, 0.55)"
        : "rgba(238, 240, 245, 0.12)";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#0b0d14",
          backgroundImage:
            "radial-gradient(circle at 14% 20%, rgba(163, 230, 53, 0.14), transparent 44%), radial-gradient(circle at 86% 20%, rgba(251, 146, 60, 0.14), transparent 44%)",
          padding: "40px 48px",
          color: "#eef0f5",
          fontFamily: "sans-serif",
        }}
      >
        {/* Top Bar */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "12px",
            }}
          >
            <span
              style={{
                fontSize: 32,
                fontWeight: 700,
                letterSpacing: "0.06em",
                color: "#eef0f5",
              }}
            >
              ALLEGEDLY
            </span>
            <span
              style={{
                fontSize: 18,
                color: "#949cb0",
              }}
            >
              5-round GitHub stat battle
            </span>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              borderRadius: "8px",
              border: "1px solid rgba(238, 240, 245, 0.14)",
              backgroundColor: "#1a1e28",
              color: "#eef0f5",
              padding: "8px 16px",
              fontSize: 18,
              fontWeight: 500,
            }}
          >
            {modeLabel}
          </div>
        </div>

        {/* Fighters Row */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "24px",
          }}
        >
          {/* Left Fighter */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              width: "490px",
              height: "340px",
              borderRadius: "16px",
              border:
                data.winner === "left"
                  ? "2px solid rgba(163, 230, 53, 0.7)"
                  : "1px solid rgba(238, 240, 245, 0.12)",
              backgroundColor: "#11141c",
              padding: "28px",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "18px",
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={left.avatarUrl}
                alt={left.login}
                width={82}
                height={82}
                style={{
                  borderRadius: "999px",
                  border: "2px solid #a3e635",
                  objectFit: "cover",
                }}
              />
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "4px",
                }}
              >
                <span style={{ fontSize: 16, color: "#bef264", fontWeight: 500 }}>
                  P1 · {left.archetype.title}
                </span>
                <span style={{ fontSize: 30, fontWeight: 600, color: "#eef0f5" }}>
                  @{left.login}
                </span>
              </div>
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "baseline",
                gap: "10px",
              }}
            >
              <span style={{ fontSize: 78, fontWeight: 600, color: "#a3e635" }}>
                {formatTenths(left.points.total)}
              </span>
              <span style={{ fontSize: 24, color: "#949cb0" }}>/ 100</span>
            </div>

            <div
              style={{
                display: "flex",
                gap: "16px",
                fontSize: 18,
                color: "#a3a9b8",
              }}
            >
              <span>{left.metrics.yearlyContributions} contribs (1y)</span>
              <span>•</span>
              <span>{left.metrics.longestStreakDays}d streak</span>
              <span>•</span>
              <span>{left.telemetry?.accountAge.label ?? ""} on GitHub</span>
            </div>
          </div>

          {/* Center VS */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: "72px",
              height: "72px",
              borderRadius: "999px",
              border: "1px solid rgba(238, 240, 245, 0.14)",
              backgroundColor: "#07080d",
              color: "#eef0f5",
              fontSize: 24,
              fontWeight: 600,
            }}
          >
            VS
          </div>

          {/* Right Fighter */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              width: "490px",
              height: "340px",
              borderRadius: "16px",
              border:
                data.winner === "right"
                  ? "2px solid rgba(251, 146, 60, 0.7)"
                  : "1px solid rgba(238, 240, 245, 0.12)",
              backgroundColor: "#11141c",
              padding: "28px",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "18px",
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={right.avatarUrl}
                alt={right.login}
                width={82}
                height={82}
                style={{
                  borderRadius: "999px",
                  border: "2px solid #fb923c",
                  objectFit: "cover",
                }}
              />
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "4px",
                }}
              >
                <span style={{ fontSize: 16, color: "#fdba74", fontWeight: 500 }}>
                  P2 · {right.archetype.title}
                </span>
                <span style={{ fontSize: 30, fontWeight: 600, color: "#eef0f5" }}>
                  @{right.login}
                </span>
              </div>
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "baseline",
                gap: "10px",
              }}
            >
              <span style={{ fontSize: 78, fontWeight: 600, color: "#fb923c" }}>
                {formatTenths(right.points.total)}
              </span>
              <span style={{ fontSize: 24, color: "#949cb0" }}>/ 100</span>
            </div>

            <div
              style={{
                display: "flex",
                gap: "16px",
                fontSize: 18,
                color: "#a3a9b8",
              }}
            >
              <span>{right.metrics.yearlyContributions} contribs (1y)</span>
              <span>•</span>
              <span>{right.metrics.longestStreakDays}d streak</span>
              <span>•</span>
              <span>{right.telemetry?.accountAge.label ?? ""} on GitHub</span>
            </div>
          </div>
        </div>

        {/* Verdict Footer */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderRadius: "16px",
            border: `1px solid ${verdictBorderColor}`,
            backgroundColor: "#11141c",
            padding: "20px 28px",
          }}
        >
          <span style={{ fontSize: 24, fontWeight: 600, color: "#eef0f5" }}>
            {verdictLabel}
          </span>
          <span style={{ fontSize: 20, color: "#a3a9b8" }}>
            {data.verdict.summary}
          </span>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      headers: {
        "Cache-Control": BATTLE_SUCCESS_CACHE_CONTROL,
      },
    },
  );
}
