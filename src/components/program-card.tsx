import Link from "next/link";
import { getExercise } from "@/lib/exercises";
import type { Program } from "@/lib/programs";
import { muscleSets, toLevels } from "@/lib/stats";
import { BodyMap } from "./body-map";
import { Icon } from "./icon";

export const programLevels = (p: Program) => toLevels(muscleSets(p.days.flatMap((d) => d.rows.map(([slug, sets]) => {
  const e = getExercise(slug);
  return { muscles: e?.muscles ?? [], secondary: e?.secondary ?? [], sets };
}))));

export function LevelChip({ level }: { level: Program["level"] }) {
  const bars = { Beginner: 1, Intermediate: 2, Advanced: 3 }[level];
  return (
    <span className="inline-flex items-center gap-2 rounded-lg bg-raised px-3 py-1.5 text-sm font-medium">
      <span className="flex items-end gap-0.5" aria-hidden>{[1, 2, 3].map((n) => <span key={n} className={`w-1 rounded-full ${n <= bars ? "bg-ink" : "bg-muted/40"}`} style={{ height: 4 + n * 3 }} />)}</span>{level}
    </span>
  );
}

/** Large figure cropped behind the title, faded into the card. */
export function Cover({ program, tall, children }: { program: Program; tall?: boolean; children: React.ReactNode }) {
  return (
    <div className={`relative isolate flex flex-col justify-end overflow-hidden bg-[radial-gradient(90%_80%_at_50%_10%,#3a3a42,var(--surface)_70%)] ${tall ? "min-h-[26rem] p-5 sm:p-8" : "min-h-72 p-5"}`}>
      <BodyMap levels={programLevels(program)} view={program.cover} className={`absolute left-1/2 top-0 -z-10 -translate-x-1/2 ${tall ? "h-[24rem]" : "h-64"}`} />
      <div className="absolute inset-0 -z-10 bg-gradient-to-t from-surface from-20% via-surface/75 via-50% to-transparent" />
      {children}
    </div>
  );
}

export function ProgramCard({ program: p, active }: { program: Program; active?: boolean }) {
  return (
    <Link href={`/programs/${p.id}`} className="panel block overflow-hidden !rounded-3xl transition active:scale-[0.99]">
      <Cover program={p}>
        <LevelRow program={p} active={active} />
        <h2 className="poster mt-3 !text-5xl">{p.name}</h2>
        <p className="mt-2 max-w-sm text-muted">{p.goal}. {p.needs}.</p>
        <p className="mt-3 flex items-center justify-between font-medium"><span>{p.days.length} days a week, {p.weeks} weeks</span><Icon name="next" className="size-5" /></p>
      </Cover>
    </Link>
  );
}
function LevelRow({ program, active }: { program: Program; active?: boolean }) {
  return <span className="flex gap-2"><LevelChip level={program.level} />{active && <span className="rounded-lg bg-ink px-3 py-1.5 text-sm font-semibold text-bg">Following</span>}</span>;
}
