import { Bricolage_Grotesque } from "next/font/google"

const fontDisplay = Bricolage_Grotesque({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-display",
})

export default function WrappedLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return <div className={fontDisplay.variable}>{children}</div>
}
