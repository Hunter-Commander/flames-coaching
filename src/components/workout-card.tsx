import Link from "next/link";
import { summaryOf } from "@/lib/exercises";
import { formatDuration, formatVolume, type Unit } from "@/lib/units";
import { Thumb } from "./thumb";

type Props = { workout: { id: string; name: string; startedAt: Date; finishedAt: Date; sets: number; volume: number }; lines: { slug: string; sets: number }[]; unit: Unit; date: string };
export function WorkoutCard({ workout: w, lines, unit, date }: Props) {
  return (
    <Link href={`/workout/${w.id}`} className="panel block p-5 transition hover:bg-raised active:scale-[0.99]">
      <span className="flex items-baseline justify-between gap-3"><span className="text-lg font-semibold">{w.name}</span><span className="shrink-0 text-sm text-muted">{date}</span></span>
      <WorkoutBody workout={w} lines={lines} unit={unit} />
    </Link>
  );
}

/** Time, volume, sets and the first few exercises. */
export function WorkoutBody({ workout: w, lines, unit }: { workout: { startedAt: Date; finishedAt: Date; sets: number; volume: number }; lines: { slug: string; sets: number }[]; unit: Unit }) {
  return (
    <>
      <span className="mt-3 flex gap-8">
        {[["Time", formatDuration(w.startedAt, w.finishedAt)], ...(w.volume ? [["Volume", formatVolume(w.volume, unit)]] : []), ["Sets", String(w.sets)]].map(([k, v]) => <span key={k}><span className="block text-sm text-muted">{k}</span><span className="font-medium tabular-nums">{v}</span></span>)}
      </span>
      <span className="mt-4 flex flex-col gap-2.5 border-t border-line pt-4">
        {lines.slice(0, 3).map((l, i) => <span key={i} className="flex items-center gap-3"><Thumb exercise={summaryOf(l.slug)} className="size-9" /><span>{l.sets} {l.sets === 1 ? "set" : "sets"} {summaryOf(l.slug).name}</span></span>)}
        {lines.length > 3 && <span className="text-sm text-muted">{lines.length - 3} more {lines.length === 4 ? "exercise" : "exercises"}</span>}
      </span>
    </>
  );
}
