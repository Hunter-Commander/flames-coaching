"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [["/today", "Today"], ["/plans", "Plans"], ["/exercises", "Exercises"], ["/history", "History"], ["/settings", "Settings"]];

export function Nav() {
  const path = usePathname();
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] sm:static sm:border-0 sm:bg-transparent sm:pb-0">
      <ul className="flex sm:gap-1">
        {links.map(([href, label]) => {
          const on = path.startsWith(href);
          return (
            <li key={href} className="flex-1">
              <Link href={href} aria-current={on ? "page" : undefined}
                className={`flex min-h-14 items-center justify-center border-t-2 px-1 text-sm sm:min-h-11 sm:border-b-2 sm:border-t-0 sm:px-3 sm:text-base ${on ? "border-accent font-medium" : "border-transparent text-muted hover:text-ink"}`}>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
