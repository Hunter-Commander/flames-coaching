"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

// 24px line icons, drawn for the phone tab bar.
const links = [
  ["/today", "Today", "M4 11l8-7 8 7v9h-5v-6H9v6H4z"],
  ["/plans", "Plans", "M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"],
  ["/exercises", "Exercises", "M7 6v12M17 6v12M4 9v6M20 9v6M7 12h10"],
  ["/history", "History", "M12 7v5l3 2M12 3a9 9 0 100 18 9 9 0 000-18"],
  ["/settings", "Settings", "M4 7h9M19 7h1M4 17h1M11 17h9M16 4.5v5M8 14.5v5"],
];

export function Nav() {
  const path = usePathname();
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] sm:static sm:border-0 sm:bg-transparent sm:pb-0">
      <ul className="flex sm:gap-1">
        {links.map(([href, label, icon]) => {
          const on = path.startsWith(href);
          return (
            <li key={href} className="flex-1">
              <Link href={href} aria-current={on ? "page" : undefined}
                className={`flex h-16 flex-col items-center justify-center gap-1 text-[13px] leading-none sm:h-11 sm:border-b-2 sm:px-3 sm:text-base ${on ? "border-accent font-semibold text-accent sm:font-medium sm:text-ink" : "border-transparent text-muted hover:text-ink"}`}>
                <svg viewBox="0 0 24 24" className="size-6 sm:hidden" fill="none" stroke="currentColor" strokeWidth={on ? 2.4 : 1.8}
                  strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={icon} /></svg>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
