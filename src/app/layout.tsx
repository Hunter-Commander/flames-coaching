import type { Metadata, Viewport } from "next";
import { Barlow_Condensed, Figtree } from "next/font/google";
import { APP_NAME } from "@/lib/brand";
import "./globals.css";

const sans = Figtree({ subsets: ["latin"], variable: "--font-body" });
const display = Barlow_Condensed({ subsets: ["latin"], weight: ["800"], variable: "--font-heading" });

export const metadata: Metadata = {
  title: { default: `${APP_NAME}: workout log`, template: `%s · ${APP_NAME}` },
  description: "Plan your workouts, log every set, and see what you lifted last time.",
  appleWebApp: { capable: true, title: APP_NAME, statusBarStyle: "black-translucent" },
};
export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: "#000000",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${display.variable}`}>
      <body>{children}</body>
    </html>
  );
}
