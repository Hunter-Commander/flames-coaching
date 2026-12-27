import type { Metadata, Viewport } from "next";
import { Barlow_Condensed, Geist } from "next/font/google";
import { COACH_NAME } from "@/lib/brand";
import { Opening } from "@/components/opening";
import "./globals.css";

const sans = Geist({ subsets: ["latin"], variable: "--font-body" });
const display = Barlow_Condensed({ subsets: ["latin"], weight: ["800"], variable: "--font-heading" });

export const metadata: Metadata = {
  title: { default: COACH_NAME, template: `%s · ${COACH_NAME}` },
  description: "Send routines, set targets and follow your clients' training.",
  appleWebApp: { capable: true, title: COACH_NAME, statusBarStyle: "black-translucent" },
};
export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: "#000000",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={`${sans.variable} ${display.variable}`}>
      <body><Opening />{children}</body>
    </html>
  );
}
