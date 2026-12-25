import { Back } from "@/components/back";
import { ProgramCard } from "@/components/program-card";
import { Submit } from "@/components/submit";
import { addTemplate } from "@/lib/actions";
import { requireUser } from "@/lib/auth";
import { summaryOf } from "@/lib/exercises";
import { programs } from "@/lib/programs";
import { getActiveRun } from "@/lib/queries";
import { templates } from "@/lib/templates";

export const metadata = { title: "Programs" };

export default async function Programs() {
  const user = await requireUser();
  const run = await getActiveRun(user.id);
  return (
    <>
      <div><Back href="/plans">Workout builder</Back><h1>Programs</h1></div>
      <ul className="grid gap-4 md:grid-cols-2">{programs.map((p) => <li key={p.id}><ProgramCard program={p} active={run?.programId === p.id} /></li>)}</ul>
      <section id="routines" className="flex flex-col gap-3">
        <h2>Single routines</h2>
        <p className="text-muted">Not after a full program? Copy one of these and edit it as you like.</p>
        <ul className="panel divide-y divide-line">
          {templates.map((t) => (
            <li key={t.id} className="flex items-center gap-4 px-edge py-4 sm:px-5">
              <div className="flex-1"><p className="font-semibold">{t.name}</p><p className="line-clamp-2 text-sm text-muted">{t.items.map(([slug]) => summaryOf(slug).name).join(", ")}</p></div>
              <form action={addTemplate.bind(null, t.id)}><Submit className="btn-quiet">Add</Submit></form>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
