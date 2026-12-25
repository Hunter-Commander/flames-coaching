import Link from "next/link";
import { Back } from "@/components/back";
import { redirect } from "next/navigation";
import { AssignForm } from "@/components/assign-form";
import { requireUser } from "@/lib/auth";
import { getClients, getCopies } from "@/lib/coach-queries";
import { dayKey, getPlans, getTimeZone } from "@/lib/queries";
import { plural } from "@/lib/schedule";

export const metadata = { title: "Assign a routine" };

export default async function Assign({ searchParams }: { searchParams: Promise<{ client?: string; routine?: string }> }) {
  const user = await requireUser(), q = await searchParams;
  const [clients, plans, copies, tz] = await Promise.all([getClients(user.id), getPlans(user.id), getCopies(user.id), getTimeZone()]);
  if (!clients.length) redirect("/coach/clients");
  const client = clients.find((c) => c.id === q.client)?.id, routine = plans.find((p) => p.id === q.routine)?.id;
  return (
    <>
      <div><Back href={client ? `/coach/clients/${client}` : "/coach/clients"}>{client ? clients.find((c) => c.id === client)!.name : "Clients"}</Back><h1>Assign a routine</h1></div>
      {plans.length ? (
        <AssignForm key={`${client}-${routine}`} client={client} routine={routine} copies={copies} today={dayKey(new Date(), tz)} clients={clients.map(({ id, name }) => ({ id, name }))}
          routines={plans.map((p) => ({ id: p.id, name: p.name, detail: plural(p.exercises.length, "exercise") }))} />
      ) : <p className="panel p-edge text-muted">You send routines from your own list. <Link className="link" href="/plans/new">Make a routine</Link> or <Link className="link" href="/programs#routines">add a ready-made one</Link>, then come back.</p>}
    </>
  );
}
