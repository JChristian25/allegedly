import type { Metadata } from "next";
import { Archivo, JetBrains_Mono, Press_Start_2P } from "next/font/google";
import { VisitBeacon } from "@/components/visit-beacon";
import { cn } from "@/lib/utils";
import "./globals.css";

const fontSans = Archivo({
  subsets: ["latin"],
  variable: "--font-sans",
});

const fontMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
});

const fontArcade = Press_Start_2P({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-arcade",
});

function resolveMetadataBase(): URL {
  const raw =
    process.env.NEXT_PUBLIC_APP_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : process.env.VERCEL_URL
        ? `https://${process.env.VERCEL_URL}`
        : "http://localhost:3000");

  try {
    return new URL(raw);
  } catch {
    return new URL("http://localhost:3000");
  }
}

export const metadata: Metadata = {
  metadataBase: resolveMetadataBase(),
  title: "Allegedly — Drop two handles. Show the receipts.",
  description:
    "Turn two public GitHub profiles into a 5-round arcade stat battle over Contributions, Streaks, Collaboration, Reach, and Account Age.",
  openGraph: {
    title: "Allegedly — Drop two handles. Show the receipts.",
    description:
      "Turn two public GitHub profiles into a 5-round arcade stat battle.",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Allegedly — Drop two handles. Show the receipts.",
    description:
      "Turn two public GitHub profiles into a 5-round arcade stat battle.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={cn(
        "dark antialiased",
        fontSans.variable,
        fontMono.variable,
        fontArcade.variable,
      )}
    >
      <body className="relative min-h-svh bg-background text-foreground selection:bg-lime-400/25 selection:text-lime-200">
        <VisitBeacon />
        {children}
      </body>
    </html>
  );
}
