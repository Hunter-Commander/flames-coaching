"use client";
import { useEffect, useMemo, useState } from "react";
import { macrosFor, type Food, type Macros } from "./food";
import { amountOf, readFoods, type Typed } from "./food-parse";

/** One food from what was typed, with everything in the list it could be. The best match comes first. */
export type Line = Typed & { id: string; options: Food[] | null };
export type Pick = { food: Food; n: number; unit: string; macros: Macros };
export const fill = (line: Omit<Typed, "name">, food: Food): Pick => {
  const { n, unit } = amountOf(food, line);
  return { food, n, unit, macros: macrosFor(food, n, unit)! };
};

const cache = new Map<string, Food[]>();
const matches = (own: Food[], name: string) => own.filter((f) => name.toLowerCase().split(/\s+/).every((w) => f.name.toLowerCase().includes(w)));

/** Reads "2 roti, 200 g paneer" and looks every food up while you type. Your own foods come first. */
export function useFoods(text: string, own: Food[]) {
  const typed = useMemo(() => readFoods(text), [text]), names = typed.map((t) => t.name.toLowerCase()), key = names.join("\n");
  const [, show] = useState(0), [failed, setFailed] = useState(false);
  useEffect(() => {
    const missing = [...new Set(key.split("\n"))].filter((n) => n && !cache.has(n));
    if (!missing.length) return setFailed(false);
    const stop = new AbortController();
    const timer = setTimeout(async () => {
      try {
        await Promise.all(missing.map(async (n) => {
          const res = await fetch(`/api/foods?q=${encodeURIComponent(n)}`, { signal: stop.signal });
          if (!res.ok) throw new Error();
          cache.set(n, await res.json());
        }));
        setFailed(false);
        show((x) => x + 1);
      } catch { if (!stop.signal.aborted) setFailed(true); }
    }, 180);
    return () => { clearTimeout(timer); stop.abort(); };
  }, [key]);
  const lines: Line[] = typed.map((t, i) => {
    const found = cache.get(names[i]);
    return { ...t, id: `${i}-${names[i]}`, options: found ? [...matches(own, t.name), ...found] : null };
  });
  return { lines, failed, ready: lines.length > 0 && lines.every((l) => l.options) };
}
