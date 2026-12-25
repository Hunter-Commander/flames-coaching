import Link from "next/link";
import { Icon } from "@/components/icon";
import { Submit } from "@/components/submit";
import { addTemplate } from "@/lib/actions";
import { getCopies, requireCoach } from "~/lib/queries";
import { summaryOf } from "@/lib/exercises";
import { getPlans } from "@/lib/queries";
import { plural } from "@/lib/schedule";
import { planMinutes } from "@/lib/stats";
import { templates } from "@/lib/templates";

export const metadata = { title: "Routines" };

export default async function CoachRoutines() {
  const { user } = await requireCoach();
  const [all, copies] = await Promise.all([getPlans(user.id), getCopies(user.id)]), plans = all.filter((p) => !p.coachId);
  return (
    <>
      <div className="flex items-center justify-between gap-3"><h1>Routines</h1><Link href="/plans/new" className="btn-quiet !min-h-11 !px-4"><Icon name="plus" className="size-5" />New routine</Link></div>
      {plans.length ? (
        <ul className="grid gap-3 md:grid-cols-2">
          {plans.map((p) => {
            const n = copies.filter((c) => c.sourceId === p.id).length;
            return (
              <li key={p.id} className="panel flex flex-col gap-4 p-edge">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0"><h2 className="break-words text-lg">{p.name}</h2><p className="mt-0.5 text-sm text-muted">{plural(p.exercises.length, "exercise")}, {planMinutes(p.exercises)} min. {n ? `Sent to ${plural(n, "client")}` : "Not sent yet"}</p></div>
                  <Link href={`/plans/${p.id}`} aria-label={`Edit ${p.name}`} className="-mr-2 -mt-2 grid size-11 shrink-0 place-items-center rounded-full text-muted hover:bg-raised hover:text-ink"><Icon name="edit" className="size-5" /></Link>
                </div>
                <p className="line-clamp-2 flex-1 text-sm text-muted">{p.exercises.map((e) => summaryOf(e.slug).name).join(", ")}</p>
                <Link href={`/assign?routine=${p.id}`} className="btn-quiet !min-h-11">Assign to clients</Link>
              </li>
            );
          })}
        </ul>
      ) : <p className="panel p-edge text-muted">None yet. Make one, or add a ready-made one below. Then send it to your clients.</p>}
      <section aria-label="Ready-made" className="flex flex-col gap-3">
        <h2>Ready-made</h2>
        <ul className="panel divide-y divide-line">
          {templates.map((t) => (
            <li key={t.id} className="flex items-center gap-4 px-edge py-4">
              <div className="min-w-0 flex-1"><p className="font-semibold">{t.name}</p><p className="line-clamp-2 text-sm text-muted">{t.items.map(([slug]) => summaryOf(slug).name).join(", ")}</p></div>
              <form action={addTemplate.bind(null, t.id)}><Submit className="btn-quiet !min-h-11">Add</Submit></form>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
