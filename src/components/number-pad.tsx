"use client";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Icon } from "./icon";

// A computer with a mouse and a wide screen has real number keys, so the pad stays out of the way there.
const desktop = "[@media(min-width:1024px)_and_(pointer:fine)]:hidden";
const box = (id: string) => document.querySelector<HTMLInputElement>(`[data-pad="${id}"]`);

/** Which number box the pad is typing into. Spread `bind(id)` on each box: it also keeps the phone's own keyboard closed. */
export function usePad() {
  const [pad, setPad] = useState<string | null>(null);
  const close = useCallback(() => { setPad(null); (document.activeElement as HTMLElement | null)?.blur?.(); }, []);
  // Where the tap began. Opening the pad can scroll the page, so the tap may end on something else.
  const inside = useRef(false);
  useEffect(() => {
    const down = (e: Event) => { inside.current = !!(e.target as Element).closest?.("[data-pad], [data-numpad]"); };
    document.addEventListener("pointerdown", down, true);
    return () => document.removeEventListener("pointerdown", down, true);
  }, []);
  useEffect(() => {
    if (!pad) return;
    // On click, not on press: closing moves the page, and the thing being tapped must not move first.
    const away = () => { if (!inside.current) setPad(null); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape" || (e.key === "Tab" && !document.activeElement?.matches("[data-pad]"))) setPad(null); };
    document.addEventListener("click", away);
    document.addEventListener("keyup", key);
    return () => { document.removeEventListener("click", away); document.removeEventListener("keyup", key); };
  }, [pad]);
  const bind = (id: string) => ({
    "data-pad": id, inputMode: "none" as const, autoComplete: "off",
    onClick: () => setPad(id), onFocus: (e: React.FocusEvent<HTMLInputElement>) => { e.target.select(); setPad(id); },
  });
  return { pad, bind, close };
}

/** Room at the end of the page, so the last boxes can scroll clear of the pad. */
export const PadSpace = () => <div aria-hidden className={`h-64 shrink-0 ${desktop}`} />;

/** The app's own number keys. Render it with `key={id}`, so each box starts with its number selected. */
export function NumberPad({ id, label, value, onChange, onClose, step, maxLength, decimal, enter }: {
  id: string; label: string; value: string; onChange: (text: string) => void; onClose: () => void; step: number; maxLength: number; decimal?: boolean;
  /** What the bottom right key does, if not moving to the next box. */
  enter?: { label: string; run: () => void };
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [first] = useState(value);
  const [touched, setTouched] = useState(false);
  const fresh = !touched && value === first; // The first key replaces the number, like typing over a selection.
  const [last, setLast] = useState(false);

  useLayoutEffect(() => {
    const all = [...document.querySelectorAll("[data-pad]")], el = box(id);
    setLast(!!el && all.at(-1) === el);
    const dock = ref.current?.parentElement;
    if (!el || !dock?.offsetHeight) return;
    const over = el.getBoundingClientRect().bottom + 28 - (window.innerHeight - dock.offsetHeight);
    if (over > 0) window.scrollBy({ top: over, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [id]);

  const put = (text: string) => { setTouched(true); onChange(text); };
  const press = (k: string) => {
    const old = fresh ? "" : value.replace(",", ".");
    if (k === "." && (!decimal || old.includes("."))) return;
    const next = k === "." && !old ? "0." : old === "0" && k !== "." ? k : old + k;
    if (next.length <= maxLength && !/\.\d{3}/.test(next)) put(next);
  };
  const nudge = (by: number) => {
    const next = Math.max(0, Math.round(((Number(value.replace(",", ".")) || 0) + by) * 100) / 100);
    if (String(next).length <= maxLength) put(String(next));
  };
  function advance() {
    if (enter) return enter.run();
    const all = [...document.querySelectorAll<HTMLInputElement>("[data-pad]")], next = all[all.findIndex((e) => e.dataset.pad === id) + 1];
    if (next) next.focus(); else onClose();
  }
  const key = (name: string, on: () => void, face: React.ReactNode, className = "bg-white/10 text-2xl hover:bg-white/15", disabled = false) => (
    <button key={name} type="button" tabIndex={-1} aria-label={name} disabled={disabled} onClick={on} className={`grid h-12 touch-manipulation select-none place-items-center rounded-xl font-semibold tabular-nums transition active:scale-95 disabled:opacity-0 ${className}`}>{face}</button>
  );
  const side = "text-base text-muted hover:bg-white/10 hover:text-ink";
  const digit = (d: string) => key(d, () => press(d), d);
  return (
    // Pressing a key must not take the cursor out of the box.
    <div ref={ref} data-numpad role="group" aria-label={`Number pad, ${label}`} onMouseDown={(e) => e.preventDefault()} className={`float thick grid grid-cols-4 gap-2 rounded-3xl p-3.5 ${desktop}`}>
      {["1", "2", "3"].map(digit)}{key("Hide number pad", onClose, <Icon name="hide" />, side)}
      {["4", "5", "6"].map(digit)}{key(`Add ${step}`, () => nudge(step), `+${step}`, side)}
      {["7", "8", "9"].map(digit)}{key(`Take off ${step}`, () => nudge(-step), `−${step}`, side)}
      {key("Decimal point", () => press("."), ".", undefined, !decimal)}{digit("0")}
      {key("Delete", () => put(fresh ? "" : value.slice(0, -1)), <Icon name="erase" />, side)}
      {key(enter ? enter.label : last ? "Close number pad" : "Next box", advance, enter ? <Icon name="check" weight={3} /> : last ? "OK" : "Next", "bg-accent text-base text-on-accent hover:bg-white/88")}
    </div>
  );
}
