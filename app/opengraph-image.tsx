import { ImageResponse } from "next/og";

export const alt = "Allegedly — Drop two handles, show the receipts";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

const ROUND_PILLS = [
  { label: "R1 Contributions", color: "#a3e635" },
  { label: "R2 Streaks", color: "#eef0f5" },
  { label: "R3 Collaboration", color: "#fb923c" },
  { label: "R4 Reach", color: "#eef0f5" },
  { label: "R5 Account Age", color: "#eef0f5" },
];

export default function OpenGraphImage() {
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
            "radial-gradient(circle at 18% 15%, rgba(163, 230, 53, 0.14), transparent 45%), radial-gradient(circle at 82% 15%, rgba(251, 146, 60, 0.14), transparent 45%)",
          padding: "56px 64px",
          color: "#eef0f5",
          fontFamily: "sans-serif",
        }}
      >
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
              borderRadius: "8px",
              border: "1px solid rgba(238, 240, 245, 0.12)",
              backgroundColor: "#11141c",
              padding: "10px 18px",
              fontSize: 18,
              color: "#949cb0",
            }}
          >
            GitHub 5-round stat battle
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              borderRadius: "8px",
              backgroundColor: "#eef0f5",
              color: "#0b0d14",
              fontWeight: 600,
              fontSize: 20,
              padding: "10px 20px",
            }}
          >
            P1 vs P2
          </div>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "16px",
          }}
        >
          <div
            style={{
              display: "flex",
              fontSize: 92,
              fontWeight: 700,
              letterSpacing: "0.06em",
              color: "#eef0f5",
            }}
          >
            ALLEGEDLY
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 34,
              color: "#949cb0",
            }}
          >
            Drop two handles, show the receipts
          </div>
        </div>

        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "12px",
          }}
        >
          {ROUND_PILLS.map((pill) => (
            <div
              key={pill.label}
              style={{
                display: "flex",
                alignItems: "center",
                borderRadius: "8px",
                border: "1px solid rgba(238, 240, 245, 0.12)",
                backgroundColor: "#11141c",
                padding: "12px 18px",
                fontSize: 20,
                fontWeight: 500,
                color: pill.color,
              }}
            >
              {pill.label}
            </div>
          ))}
        </div>
      </div>
    ),
    {
      ...size,
    },
  );
}
