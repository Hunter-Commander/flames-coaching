import type { Metadata, Viewport } from "next";
import { Barlow_Condensed, Geist } from "next/font/google";
import { APP_NAME } from "@/lib/brand";
import "./globals.css";

const sans = Geist({ subsets: ["latin"], variable: "--font-body" });
const display = Barlow_Condensed({ subsets: ["latin"], weight: ["800"], variable: "--font-heading" });

export const metadata: Metadata = {
  title: { default: `${APP_NAME} Coach`, template: `%s · ${APP_NAME} Coach` },
  description: "Send routines, set targets and follow your clients' training.",
  appleWebApp: { capable: true, title: `${APP_NAME} Coach`, statusBarStyle: "black-translucent" },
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
