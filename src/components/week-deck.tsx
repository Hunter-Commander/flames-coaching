"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Icon } from "./icon";
import { SideButton } from "./side-button";

export type DeckDay = { key: string; short: string; label: string; plan: string; state: "done" | "planned" | "rest"; today?: boolean; /** Workouts that day, when it can be more than one. */ count?: number };
type Props = {
  title: string; text: string; /** Reads the text out without showing it. */ quiet?: boolean; days: DeckDay[]; start: number;
  /** The weeks on either side, or null at the ends. */
  back: string | null; next: string | null;
  /** One per day, in order. */
  slides: React.ReactNode[];
};
const useEarly = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** A week in one panel. Swipe the workout to change day; going past either end opens the week next to it. */
export function WeekDeck({ title, text, quiet, days, start, back, next, slides }: Props) {
  const router = useRouter(), deck = useRef<HTMLDivElement>(null), timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [at, setAt] = useState(start);
  const lead = back ? 1 : 0; // The page before the first day, which leads to the week before.
  const before = back && `${back}&day=${days.length}`, after = next && `${next}&day=1`;

  const shown = useRef(start), width = useRef(0), last = useRef(0);
  const touched = useRef(false); // Someone is moving it, until it comes to rest. A pause between scroll events can also be a slow phone.
  // Opens on the right day, and stays on it when the screen turns or changes size.
  useEarly(() => {
    const el = deck.current;
    if (!el) return;
    const place = () => { if (el.clientWidth === width.current) return; width.current = el.clientWidth; last.current = el.scrollLeft = (shown.current + lead) * el.clientWidth; };
    place();
    const watch = new ResizeObserver(place);
    watch.observe(el);
    return () => watch.disconnect();
  }, [lead]);
  useEffect(() => () => clearTimeout(timer.current), []);
  // As tall as the day on show, so a short day has no gap under it.
  const [height, setHeight] = useState<number>();
  useEarly(() => {
    const slide = deck.current?.children[at + lead];
    if (!slide) return;
    const fit = () => setHeight((slide as HTMLElement).offsetHeight);
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(slide);
    return () => watch.disconnect();
  }, [at, lead]);

  const [used, setUsed] = useState(false); // Opens at its height, and only glides to a new one once someone changes day.
  const touch = () => { touched.current = true; setUsed(true); };
  function show(i: number) {
    const el = deck.current;
    touch();
    el?.scrollTo({ left: (i + lead) * el.clientWidth, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }
  function moved() {
    const el = deck.current;
    if (!el?.clientWidth || el.clientWidth !== width.current) return;
    // The browser can jump to another day by itself during a resize too quick to be observed.
    if (!touched.current && Math.abs(el.scrollLeft - last.current) > el.clientWidth / 2) { el.scrollLeft = last.current; return; }
    last.current = el.scrollLeft;
    const i = Math.round(el.scrollLeft / el.clientWidth) - lead;
    if (days[i]) { shown.current = i; setAt(i); }
    clearTimeout(timer.current);
    const to = i < 0 ? before : i >= days.length ? after : null;
    // Waits for the swipe to come to rest, so a half swipe back doesn't change week.
    timer.current = setTimeout(() => { if (!("onscrollend" in window)) touched.current = false; if (to) router.replace(to, { scroll: false }); }, 180);
  }

  const arrow = (href: string | null, label: string, side: "left" | "right") => (href ? <SideButton href={href} scroll={false} label={label} side={side} /> : null);
  const edge = (label: string) => <div className="grid w-full shrink-0 snap-center snap-always place-items-center p-5" inert><span className="text-muted">{label}</span></div>;

  return (
    <div className="flex flex-col gap-2 sm:gap-3">
      {/* The arrow columns keep their width when there is no arrow, so the title stays in the middle. */}
      <div className="-mx-1.5 grid min-h-12 grid-cols-[3rem_minmax(0,1fr)_3rem] items-center">
        <div>{arrow(back, "Week before", "left")}</div>
        <div className="text-center"><h2 className="!text-3xl sm:!text-4xl">{title}</h2>{text && <p className={quiet ? "sr-only" : "text-sm text-muted"}>{text}</p>}</div>
        <div>{arrow(next, "Week after", "right")}</div>
      </div>
      <div role="group" aria-label="Days" className="-mx-1 grid gap-1" style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}>
        {days.map((d, i) => (
          <button key={d.key} type="button" aria-pressed={i === at} aria-label={`${d.label}, ${d.today ? "today, " : ""}${d.state === "rest" ? "rest day" : d.state}`} onClick={() => show(i)}
            className={`flex min-h-13 flex-col items-center justify-center gap-0.5 rounded-xl text-sm transition-colors ${i === at ? "bg-ink font-semibold text-bg shadow-lg shadow-black/50" : d.today ? "font-semibold text-link hover:bg-raised" : "text-muted hover:bg-raised"}`}>
            <span>{d.short}</span>
            {d.state === "done" ? <span className="grid size-5 place-items-center rounded-full bg-done text-on-done"><Icon name="check" className="size-3.5" weight={3.2} /></span>
              : <span className="grid size-5 place-items-center">{d.state === "rest" ? <span className="h-0.5 w-2.5 rounded-full bg-muted/50" /> : <span className="flex gap-0.5">{Array.from({ length: Math.min(3, d.count ?? 1) }, (_, n) => <span key={n} className={`rounded-full bg-(--mark) ${(d.count ?? 1) > 1 ? "size-2" : "size-2.5"}`} />)}</span>}</span>}
          </button>
        ))}
      </div>
      <p className="sr-only" role="status">{days[at].label}, {days[at].plan}</p>
      <div className="stage">
      <div ref={deck} onScroll={moved} onScrollEnd={() => { touched.current = false; }} onTouchStart={touch} onPointerDown={touch} onWheel={touch} onKeyDown={touch} className="deck" style={{ height, transition: used ? undefined : "none" }}>
        {before && edge("Week before")}
        {slides.map((s, i) => <div key={days[i].key} inert={i !== at} className="w-full shrink-0 snap-center snap-always p-4 min-[360px]:px-5 sm:p-8" style={i === start ? { scrollInitialTarget: "nearest" } as React.CSSProperties : undefined}>{s}</div>)}
        {after && edge("Week after")}
      </div>
      </div>
    </div>
  );
}
