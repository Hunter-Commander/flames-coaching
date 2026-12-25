import type { SetKind } from "@/lib/schema";
import { Icon } from "./icon";

export const kinds: Record<SetKind, { letter: string; name: string; hint: string; className: string }> = {
  work: { letter: "", name: "Working set", hint: "Counts towards volume and records", className: "text-ink" },
  warmup: { letter: "W", name: "Warm-up", hint: "Logged, but not counted", className: "text-gold" },
  drop: { letter: "D", name: "Drop set", hint: "Lighter, straight after the last one", className: "text-link" },
  failure: { letter: "F", name: "To failure", hint: "No more reps left", className: "text-danger" },
};
export function SetTag({ kind, n }: { kind: SetKind; n: number }) {
  return <span className={`grid h-7 w-8 shrink-0 place-items-center rounded-md bg-raised text-sm font-semibold ${kinds[kind].className}`}>{kinds[kind].letter || n}<span className="sr-only"> {kinds[kind].name}</span></span>;
}

/** The choices in a "Set type" sheet. */
export function SetKinds({ value, onPick }: { value: SetKind; onPick: (kind: SetKind) => void }) {
  return (Object.keys(kinds) as SetKind[]).map((k) => (
    <button key={k} type="button" className="sheet-item py-2" aria-pressed={value === k} onClick={() => onPick(k)}>
      <span className={`grid size-9 place-items-center rounded-lg bg-raised ${kinds[k].className}`}>{kinds[k].letter || "1"}</span>
      <span className="flex-1"><span className="block">{kinds[k].name}</span><span className="text-sm font-normal text-muted">{kinds[k].hint}</span></span>
      {value === k && <Icon name="check" className="size-5" weight={3} />}
    </button>
  ));
}
