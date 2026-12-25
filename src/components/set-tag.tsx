import type { SetKind } from "@/lib/schema";
export const kinds: Record<SetKind, { letter: string; name: string; hint: string; className: string }> = {
  work: { letter: "", name: "Working set", hint: "Counts towards volume and records", className: "text-ink" },
  warmup: { letter: "W", name: "Warm-up", hint: "Logged, but not counted", className: "text-gold" },
  drop: { letter: "D", name: "Drop set", hint: "Lighter, straight after the last one", className: "text-link" },
  failure: { letter: "F", name: "To failure", hint: "No more reps left", className: "text-danger" },
};
export function SetTag({ kind, n }: { kind: SetKind; n: number }) {
  return <span className={`grid h-7 w-8 shrink-0 place-items-center rounded-md bg-raised text-sm font-semibold ${kinds[kind].className}`}>{kinds[kind].letter || n}<span className="sr-only"> {kinds[kind].name}</span></span>;
}
