import Link from "next/link";
import { notFound } from "next/navigation";
import { Back } from "@/components/back";
import { PlanEditor } from "@/components/plan-editor";
import { summaryOf } from "@/lib/exercises";
import { setsOf } from "@/lib/plan-sets";
import { dayKey, getPlans, getTimeZone } from "@/lib/queries";
import { plural } from "@/lib/schedule";
import { saveClientRoutine } from "~/lib/actions";
import { getClient, requireCoach } from "~/lib/queries";

export const metadata = { title: "New workout for a client" };

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ from?: string }> }) {
  const { user } = await requireCoach(), client = await getClient(user.id, (await params).id);
  if (!client) notFound();
  const { from } = await searchParams, plans = (await getPlans(user.id)).filter((p) => !p.coachId), start = plans.find((p) => p.id === from), here = `/clients/${client.id}`;
  return (
    <>
      <div><Back href={here}>{client.name}</Back><h1>New workout for {client.name}</h1><p className="mt-1 text-muted">Only {client.name} gets this one. It stays out of your Routines list.</p></div>
      {!start && plans.length > 0 && (
        <details className="panel"><summary className="flex min-h-14 items-center px-edge font-semibold">Start from one of your routines</summary>
          <ul className="divide-y divide-line border-t border-line">{plans.map((p) => (
            <li key={p.id}><Link href={`${here}/routines/new?from=${p.id}`} className="flex min-h-14 items-center justify-between gap-3 px-edge py-2 transition hover:bg-raised"><span className="min-w-0 break-words font-medium">{p.name}</span><span className="shrink-0 text-sm text-muted">{plural(p.exercises.length, "exercise")}</span></Link></li>
          ))}</ul></details>
      )}
      <PlanEditor key={start?.id} owner={`${user.id}-${client.id}-${start?.id ?? ""}`} unit={user.unit} forClients id={null} name={start?.name ?? ""} today={dayKey(new Date(), await getTimeZone())}
        items={(start?.exercises ?? []).map((e) => ({ exercise: summaryOf(e.slug), sets: setsOf(e), linked: e.linked }))}
        save={saveClientRoutine.bind(null, client.id, null)} done="Save and pick days" back={here} />
    </>
  );
}
