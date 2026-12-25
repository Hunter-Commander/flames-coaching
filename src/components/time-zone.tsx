"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Tells the server the browser's time zone, so dates and "this week" are right. */
export function TimeZone({ current }: { current: string }) {
  const router = useRouter();
  useEffect(() => {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (!tz || tz === current) return;
    const cookie = `tz=${encodeURIComponent(tz)}`;
    if (document.cookie.split("; ").includes(cookie)) return;
    document.cookie = `${cookie}; path=/; max-age=31536000; samesite=lax`;
    router.refresh();
  }, [current, router]);
  return null;
}
