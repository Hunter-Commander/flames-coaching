"use client";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { setGoing, useGoing } from "@/lib/going";

/** Answers a tapped link at once: the tabs move straight away (tabs.tsx), and a line at the top shows if the page takes a moment. */
export function OnTheWay() {
  const path = usePathname(), query = String(useSearchParams()), going = useGoing();
  useEffect(() => { setGoing(null); }, [path, query]);
  useEffect(() => {
    let giveUp: ReturnType<typeof setTimeout>;
    const tap = (e: MouseEvent) => {
      const a = (e.target as Element).closest?.("a");
      if (!a?.href || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target || a.hasAttribute("download")) return;
      const to = new URL(a.href);
      if (to.origin !== location.origin || to.pathname + to.search === location.pathname + location.search) return;
      setGoing(to.pathname + to.search);
      clearTimeout(giveUp);
      giveUp = setTimeout(() => setGoing(null), 10000);
    };
    document.addEventListener("click", tap, true);
    return () => { document.removeEventListener("click", tap, true); clearTimeout(giveUp); setGoing(null); };
  }, []);
  return going ? <div key={going} role="progressbar" aria-label="Loading" className="on-the-way pointer-events-none fixed inset-x-0 top-0 z-50 h-0.75 origin-left bg-ink" /> : null;
}
