import type { Metadata } from "next";
import { JetBrains_Mono, Press_Start_2P, Space_Grotesk } from "next/font/google";
import { cn } from "@/lib/utils";
import "./globals.css";

const fontSans = Space_Grotesk({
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

export const metadata: Metadata = {
  title: "Allegedly — Drop two handles. Show the receipts.",
  description:
    "Turn two public GitHub profiles into a three-round arcade stat battle over Activity, Collaboration, and Project Reach.",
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
        <div className="crt-scanlines" aria-hidden="true" />
        <div className="relative z-10">{children}</div>
      </body>
    </html>
  );
}
