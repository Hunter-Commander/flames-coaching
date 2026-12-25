import Link from "next/link";
import { summaryOf } from "@/lib/exercises";
import { formatDuration, formatVolume, type Unit } from "@/lib/units";
import { Icon } from "./icon";
import { Thumb } from "./thumb";

type Props = { workout: { id: string; name: string; startedAt: Date; finishedAt: Date; sets: number; volume: number }; lines: { slug: string; sets: number }[]; unit: Unit; timeZone: string };
/** One line of the log, led by its date. */
export function WorkoutRow({ workout: w, lines, unit, timeZone }: Props) {
  const part = (o: Intl.DateTimeFormatOptions) => w.startedAt.toLocaleDateString("en", { ...o, timeZone });
  return (
    <Link href={`/workout/${w.id}`} className="flex items-center gap-4 px-edge py-3.5 transition hover:bg-raised sm:px-5">
      <span className="w-9 shrink-0 text-center"><span className="block text-sm text-muted">{part({ weekday: "short" })}</span><span className="figure block text-2xl">{part({ day: "numeric" })}</span></span>
      <span className="min-w-0 flex-1"><span className="block truncate text-lg font-semibold leading-snug">{w.name}</span>
        <span className="block text-sm text-muted">{[formatDuration(w.startedAt, w.finishedAt), `${w.sets} ${w.sets === 1 ? "set" : "sets"}`, ...(w.volume ? [formatVolume(w.volume, unit)] : [])].join(", ")}</span>
        <span className="block truncate text-sm text-muted">{lines.map((l) => summaryOf(l.slug).name).join(", ")}</span></span>
      <Icon name="next" className="size-4 text-muted" />
    </Link>
  );
}

/** Time, volume, sets and the first few exercises. */
export function WorkoutBody({ workout: w, lines, unit }: { workout: { startedAt: Date; finishedAt: Date; sets: number; volume: number }; lines: { slug: string; sets: number }[]; unit: Unit }) {
  return (
    <>
      <span className="mt-3 flex gap-8">
        {[["Time", formatDuration(w.startedAt, w.finishedAt)], ...(w.volume ? [["Volume", formatVolume(w.volume, unit)]] : []), ["Sets", String(w.sets)]].map(([k, v]) => <span key={k}><span className="block text-sm text-muted">{k}</span><span className="figure mt-0.5 block text-2xl">{v}</span></span>)}
      </span>
      <span className="mt-4 flex flex-col gap-2.5 border-t border-line pt-4">
        {lines.slice(0, 3).map((l, i) => <span key={i} className="flex items-center gap-3"><Thumb exercise={summaryOf(l.slug)} className="size-9" /><span>{l.sets} {l.sets === 1 ? "set" : "sets"} {summaryOf(l.slug).name}</span></span>)}
        {lines.length > 3 && <span className="text-sm text-muted">{lines.length - 3} more {lines.length === 4 ? "exercise" : "exercises"}</span>}
      </span>
    </>
  );
}
