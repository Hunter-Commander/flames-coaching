"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Icon } from "./icon";

export type DeckDay = { key: string; short: string; label: string; plan: string; state: "done" | "planned" | "rest"; today?: boolean; /** Workouts that day, when it can be more than one. */ count?: number };
type Props = {
  title: string; text: string; days: DeckDay[]; start: number;
  /** The weeks on either side, or null at the ends. */
  back: string | null; next: string | null;
  /** One per day, in order. */
  slides: React.ReactNode[];
};
const useEarly = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** A week in one panel. Swipe the workout to change day; going past either end opens the week next to it. */
export function WeekDeck({ title, text, days, start, back, next, slides }: Props) {
  const router = useRouter(), deck = useRef<HTMLDivElement>(null), timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [at, setAt] = useState(start);
  const lead = back ? 1 : 0; // The page before the first day, which leads to the week before.
  const before = back && `${back}&day=${days.length}`, after = next && `${next}&day=1`;

  const shown = useRef(start), width = useRef(0), last = useRef(0);
  const touched = useRef(false); // Someone is moving it, until it comes to rest.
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

  const touch = () => { touched.current = true; };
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
    timer.current = setTimeout(() => { touched.current = false; if (to) router.replace(to, { scroll: false }); }, 180);
  }

  const arrow = (href: string | null, label: string, icon: "back" | "next") => (href
    ? <Link href={href} scroll={false} aria-label={label} className="grid size-11 place-items-center rounded-full text-muted transition hover:bg-raised hover:text-ink active:scale-95"><Icon name={icon} className="size-5" /></Link>
    : <span className="size-11" />);
  const edge = (label: string) => <div className="grid w-full shrink-0 snap-center snap-always place-items-center p-5" inert><span className="text-muted">{label}</span></div>;
  const beside = (i: number, side: "left" | "right") => {
    const d = days[i], href = side === "left" ? before : after, look = `flex min-h-11 min-w-0 flex-1 items-center gap-1.5 rounded-xl px-1.5 py-1 text-sm leading-tight transition hover:bg-raised ${side === "right" ? "justify-end text-right" : "text-left"}`;
    const inner = (top: string, bottom: string) => (
      <>
        {side === "left" && <Icon name="back" className="size-4 text-muted" />}
        <span className="min-w-0"><span className="block text-muted">{top}</span><span className="block truncate font-medium">{bottom}</span></span>
        {side === "right" && <Icon name="next" className="size-4 text-muted" />}
      </>
    );
    if (d) return <button type="button" className={look} aria-label={`${side === "left" ? "Day before" : "Day after"}: ${d.label}, ${d.plan}`} onClick={() => show(i)}>{inner(d.short, d.plan)}</button>;
    return href ? <Link href={href} replace scroll={false} className={look}>{inner(side === "left" ? "Week before" : "Week after", "Open")}</Link> : <span className="flex-1" />;
  };

  return (
    <div className="panel overflow-hidden">
      <div className="flex items-center justify-between gap-2 p-1.5">{arrow(back, "Week before", "back")}<div className="flex flex-wrap items-baseline justify-center gap-x-2 text-center"><h2 className="!text-lg">{title}</h2><p className="text-sm text-muted">{text}</p></div>{arrow(next, "Week after", "next")}</div>
      <div role="group" aria-label="Days" className="grid gap-1 border-b border-line px-2 pb-2" style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}>
        {days.map((d, i) => (
          <button key={d.key} type="button" aria-pressed={i === at} aria-label={`${d.label}, ${d.today ? "today, " : ""}${d.state === "rest" ? "rest day" : d.state}`} onClick={() => show(i)}
            className={`flex min-h-13 flex-col items-center justify-center gap-0.5 rounded-xl text-sm transition-colors ${i === at ? "bg-ink font-semibold text-bg" : d.today ? "font-semibold text-link hover:bg-raised" : "text-muted hover:bg-raised"}`}>
            <span>{d.short}</span>
            {d.state === "done" ? <span className="grid size-5 place-items-center rounded-full bg-done text-on-done"><Icon name="check" className="size-3.5" weight={3.2} /></span>
              : <span className="grid size-5 place-items-center">{d.state === "rest" ? <span className="h-0.5 w-2.5 rounded-full bg-muted/50" /> : <span className="flex gap-0.5">{Array.from({ length: Math.min(3, d.count ?? 1) }, (_, n) => <span key={n} className={`rounded-full bg-(--mark) ${(d.count ?? 1) > 1 ? "size-2" : "size-2.5"}`} />)}</span>}</span>}
          </button>
        ))}
      </div>
      <p className="sr-only" role="status">{days[at].label}, {days[at].plan}</p>
      <div ref={deck} onScroll={moved} onTouchStart={touch} onPointerDown={touch} onWheel={touch} onKeyDown={touch} className="deck" style={{ height }}>
        {before && edge("Week before")}
        {slides.map((s, i) => <div key={days[i].key} inert={i !== at} className="w-full shrink-0 snap-center snap-always p-4 sm:p-6" style={i === start ? { scrollInitialTarget: "nearest" } as React.CSSProperties : undefined}>{s}</div>)}
        {after && edge("Week after")}
      </div>
      <div className="flex items-stretch gap-2 border-t border-line p-1.5">{beside(at - 1, "left")}{beside(at + 1, "right")}</div>
    </div>
  );
}
