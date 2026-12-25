import Link from "next/link";
import { Submit } from "@/components/submit";
import { addTemplate, startWorkout } from "@/lib/actions";
import { requireUser } from "@/lib/auth";
import { summaryOf } from "@/lib/exercises";
import { getPlans } from "@/lib/queries";
import { templates } from "@/lib/templates";

export const metadata = { title: "Plans" };

export default async function Plans() {
  const user = await requireUser();
  const plans = await getPlans(user.id);
  return (
    <>
      <div className="flex items-center justify-between gap-4">
        <h1>Plans</h1>
        <Link href="/plans/new" className="btn-primary">New plan</Link>
      </div>
      {plans.length > 0 && (
        <ul className="flex flex-col gap-4">
          {plans.map((p) => (
            <li key={p.id} className="panel p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
                <h2 className="w-full sm:w-auto">{p.name}</h2>
                <div className="order-last flex w-full gap-2 sm:order-none sm:w-auto [&>*]:flex-1">
                  <Link href={`/plans/${p.id}`} className="btn-quiet" aria-label={`Edit ${p.name}`}>Edit</Link>
                  <form action={startWorkout.bind(null, p.id)}><Submit className="btn-primary w-full">Start</Submit></form>
                </div>
              </div>
              <ul className="mt-3 divide-y divide-line">
                {p.exercises.map((e) => (
                  <li key={e.id} className="flex justify-between gap-4 py-2">
                    <Link href={`/exercises/${e.slug}`} className="hover:underline">{summaryOf(e.slug).name}</Link>
                    <span className="shrink-0 tabular-nums text-muted">{e.sets} × {e.reps}</span>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
      <section className="flex flex-col gap-3">
        <h2>Ready-made plans</h2>
        <p className="text-muted">Adding one makes your own copy to edit.</p>
        <ul className="panel divide-y divide-line">
          {templates.map((t) => (
            <li key={t.id} className="flex items-center justify-between gap-4 p-4 sm:px-5">
              <div><p className="font-medium">{t.name}</p><p className="text-sm text-muted">{t.blurb}</p></div>
              <form action={addTemplate.bind(null, t.id)}><Submit className="btn-quiet">Add</Submit></form>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
