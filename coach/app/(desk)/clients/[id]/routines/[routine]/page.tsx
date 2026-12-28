import { notFound } from "next/navigation";
import { Back } from "@/components/back";
import { PlanEditor } from "@/components/plan-editor";
import { Submit } from "@/components/submit";
import { summaryOf } from "@/lib/exercises";
import { setsOf } from "@/lib/plan-sets";
import { dayKey, getTimeZone } from "@/lib/queries";
import { deleteClientRoutine, saveClientRoutine } from "~/lib/actions";
import { getClient, getClientRoutines, getCopies, requireCoach } from "~/lib/queries";

export const metadata = { title: "Edit a client's workout" };

export default async function Page({ params }: { params: Promise<{ id: string; routine: string }> }) {
  const { user } = await requireCoach(), { id, routine } = await params, client = await getClient(user.id, id);
  const plan = client && (await getClientRoutines(user.id, client.id)).find((p) => p.id === routine);
  if (!client || !plan) notFound();
  const sent = (await getCopies(user.id)).some((c) => c.sourceId === plan.id);
  return (
    <>
      <div><Back href={`/clients/${client.id}`}>{client.name}</Back><h1>Edit workout</h1><p className="mt-1 text-muted">{sent ? `Saving updates it for ${client.name} right away.` : `${client.name} doesn't have this yet. Send it from their page.`}</p></div>
      <PlanEditor owner={user.id} unit={user.unit} forClients id={plan.id} name={plan.name} today={dayKey(new Date(), await getTimeZone())}
        items={plan.exercises.map((e) => ({ exercise: summaryOf(e.slug), sets: setsOf(e), linked: e.linked }))}
        save={saveClientRoutine.bind(null, client.id, plan.id)} done="Save workout" back={`/clients/${client.id}`} />
      <form action={deleteClientRoutine.bind(null, client.id, plan.id)}>
        <Submit className="btn-text !px-0 !text-danger" confirm={{ title: `Delete ${plan.name}?`, text: sent ? `${client.name} loses it too. Workouts they already did stay in their log.` : `It was never sent to ${client.name}.`, action: "Delete workout" }}>Delete workout</Submit>
      </form>
    </>
  );
}
