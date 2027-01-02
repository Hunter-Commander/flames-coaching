import Link from "next/link";
import { Back } from "@/components/back";
import { redirect } from "next/navigation";
import { AssignForm } from "~/components/assign-form";
import { getClientRoutines, getClients, getCopies, requireCoach } from "~/lib/queries";
import { dayKey, getPlans, getTimeZone } from "@/lib/queries";
import { plural } from "@/lib/schedule";

export const metadata = { title: "Assign a routine" };

export default async function Assign({ searchParams }: { searchParams: Promise<{ client?: string; routine?: string }> }) {
  const { user } = await requireCoach(), q = await searchParams;
  const [clients, all, copies, tz] = await Promise.all([getClients(user.id), getPlans(user.id), getCopies(user.id), getTimeZone()]);
  const plans = all.filter((p) => !p.coachId);
  if (!clients.length) redirect("/clients");
  const client = clients.find((c) => c.id === q.client)?.id, own = client && q.routine ? (await getClientRoutines(user.id, client)).find((p) => p.id === q.routine) : undefined;
  const list = own ? [own] : plans, routine = list.find((p) => p.id === q.routine)?.id;
  return (
    <>
      <div><Back href={client ? `/clients/${client}` : "/clients"}>{client ? clients.find((c) => c.id === client)!.name : "Clients"}</Back><h1>{own ? `Send ${own.name}` : "Assign a routine"}</h1></div>
      {list.length ? (
        <AssignForm key={`${client}-${routine}`} own={!!own} client={client} routine={routine} copies={copies} today={dayKey(new Date(), tz)} clients={clients.map(({ id, name, image }) => ({ id, name, image }))}
          routines={list.map((p) => ({ id: p.id, name: p.name, detail: plural(p.exercises.length, "exercise") }))} />
      ) : <p className="panel p-edge text-muted">You send routines from your own list. <Link className="link" href="/plans/new">Make a routine</Link> or <Link className="link" href="/plans">add a ready-made one</Link>, then come back.</p>}
    </>
  );
}
