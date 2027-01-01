"use client";
/* Adapted from coss ui, "Tabs with full rounded triggers" (@coss/p-tabs-5): https://coss.com/ui/r/p-tabs-5.json */
import { Tabs as Base } from "@base-ui/react/tabs";
import Link from "next/link";
import { useGoing } from "@/lib/going";
import { Icon, type IconName } from "./icon";

const track = "relative isolate rounded-full p-1.5";
const pill = "pill absolute -z-1 rounded-full duration-200 ease-in-out motion-reduce:transition-none";

/** Tabs that swap what is shown in place. The arrow keys move between them. */
export const Tabs = Base.Root;
export const TabsPanel = Base.Panel;

export function TabsList({ label, className = "", children }: { label: string; className?: string; children: React.ReactNode }) {
  return (
    <Base.List activateOnFocus aria-label={label} className={`${track} well flex ${className}`}>
      {children}
      <Base.Indicator className={`${pill} left-(--active-tab-left) top-(--active-tab-top) h-(--active-tab-height) w-(--active-tab-width) transition-[left,width]`} />
    </Base.List>
  );
}

export function TabsTab({ value, children }: { value: string | number; children: React.ReactNode }) {
  return (
    <Base.Tab value={value} className="flex min-h-11 min-w-0 grow items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-4 text-sm font-semibold text-muted transition-colors hover:text-ink data-active:text-ink">
      {children}
    </Base.Tab>
  );
}

/** The same look for links between pages. With icons it stands taller on a phone. */
export function LinkTabs({ label, items, className = "" }: { label: string; items: { href: string; label: string; on: boolean; icon?: IconName }[]; className?: string }) {
  const going = useGoing(), next = items.findIndex((i) => i.href === going), at = next >= 0 ? next : items.findIndex((i) => i.on);
  return (
    <nav aria-label={label} className={`${track} ${className}`}>
      {at >= 0 && <span aria-hidden className={`${pill} inset-y-1.5 left-1.5 transition-[translate]`} style={{ width: `calc((100% - 0.75rem) / ${items.length})`, translate: `${at * 100}% 0` }} />}
      <ul className="grid auto-cols-fr grid-flow-col">
        {items.map(({ href, label, icon }, i) => {
          const on = i === at;
          return (
          <li key={href}>
            <Link href={href} aria-current={on ? "page" : undefined}
              className={`flex items-center justify-center whitespace-nowrap rounded-full transition-colors ${icon ? "h-11 flex-col gap-0.5 text-xs font-medium leading-none sm:h-11 sm:px-4 sm:text-base" : "h-11 px-4 font-semibold"} ${on ? "text-ink" : "text-muted hover:text-ink"}`}>
              {icon && <Icon name={icon} className="size-5 sm:hidden" weight={on ? 2.6 : 1.9} />}
              {label}
            </Link>
          </li>
          );
        })}
      </ul>
    </nav>
  );
}
