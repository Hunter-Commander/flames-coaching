import Link from "next/link";
import { BodyMap } from "@/components/body-map";
import { Icon } from "@/components/icon";
import { Submit } from "@/components/submit";
import { addTemplate, startWorkout } from "@/lib/actions";
import { requireUser } from "@/lib/auth";
import { getExercise, summaryOf } from "@/lib/exercises";
import { formatDate, getPlanDates, getPlans, getTimeZone } from "@/lib/queries";
import { muscleSets, planMinutes, toLevels } from "@/lib/stats";
import { templates } from "@/lib/templates";

export const metadata = { title: "Plans" };

const levels = (items: { slug: string; sets: number }[]) => toLevels(muscleSets(items.map((i) => {
  const e = getExercise(i.slug);
  return { muscles: e?.muscles ?? [], secondary: e?.secondary ?? [], sets: i.sets };
})));

export default async function Plans() {
  const user = await requireUser();
  const [plans, dates, tz] = await Promise.all([getPlans(user.id), getPlanDates(user.id), getTimeZone()]);
  return (
    <>
      <div className="flex items-center justify-between gap-4">
        <h1>Plans</h1>
        <Link href="/plans/new" className="btn-quiet"><Icon name="plus" className="size-5" />New plan</Link>
      </div>
      {plans.length > 0 && (
        <ul className="grid gap-4 md:grid-cols-2">
          {plans.map((p) => (
            <li key={p.id} className="panel flex flex-col gap-4 p-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2>{p.name}</h2>
                  <p className="mt-1 text-sm text-muted">About {planMinutes(p.exercises)} min. {dates[p.id] ? `Last done ${formatDate(dates[p.id], tz)}` : "Not done yet"}</p>
                </div>
                <BodyMap levels={levels(p.exercises)} className="h-24 w-20 shrink-0" />
              </div>
              <ul className="flex-1 divide-y divide-line">
                {p.exercises.map((e) => (
                  <li key={e.id} className="flex justify-between gap-4 py-2.5">
                    <Link href={`/exercises/${e.slug}`} className="hover:underline">{summaryOf(e.slug).name}</Link>
                    <span className="shrink-0 tabular-nums text-muted">{e.sets} × {e.reps}</span>
                  </li>
                ))}
              </ul>
              <div className="flex gap-2">
                <form action={startWorkout.bind(null, p.id)} className="flex-1"><Submit className="btn-primary w-full"><Icon name="play" className="size-5" />Start</Submit></form>
                <Link href={`/plans/${p.id}`} className="btn-quiet" aria-label={`Edit ${p.name}`}>Edit</Link>
              </div>
            </li>
          ))}
        </ul>
      )}
      <section className="flex flex-col gap-3">
        <h2>Ready-made plans</h2>
        <p className="text-muted">Adding one makes your own copy to edit.</p>
        <ul className="grid gap-3 md:grid-cols-3">
          {templates.map((t) => (
            <li key={t.id} className="panel flex items-center gap-4 p-4">
              <BodyMap levels={levels(t.items.map(([slug, sets]) => ({ slug, sets })))} className="h-20 w-16 shrink-0" />
              <div className="flex-1"><p className="text-lg font-semibold">{t.name}</p><p className="text-sm text-muted">{t.blurb}</p></div>
              <form action={addTemplate.bind(null, t.id)}><Submit className="btn-quiet">Add</Submit></form>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
