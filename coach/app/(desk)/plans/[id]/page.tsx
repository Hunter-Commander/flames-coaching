import { notFound } from "next/navigation";
import { Back } from "@/components/back";
import { PlanEditor } from "@/components/plan-editor";
import { Submit } from "@/components/submit";
import { deletePlan } from "@/lib/actions";
import { requireCoach } from "~/lib/queries";
import { summaryOf } from "@/lib/exercises";
import { dayKey, getPlan, getTimeZone } from "@/lib/queries";
import { setsOf } from "@/lib/plan-sets";
import { scheduleOf } from "@/lib/schedule";

export const metadata = { title: "Edit routine" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { user } = await requireCoach(), plan = await getPlan(user.id, (await params).id);
  if (!plan || plan.coachId) notFound();
  return (
    <>
      <div><Back href="/plans">Routines</Back><h1>Edit routine</h1><p className="mt-1 text-muted">Clients keep the version you sent. Assign it again to update theirs.</p></div>
      <PlanEditor owner={user.id} unit={user.unit} forClients id={plan.id} name={plan.name} schedule={scheduleOf(plan)} today={dayKey(new Date(), await getTimeZone())} items={plan.exercises.map((e) => ({
        exercise: summaryOf(e.slug), sets: setsOf(e), linked: e.linked,
      }))} />
      <form action={deletePlan.bind(null, plan.id)}>
        <Submit className="btn-text !px-0 !text-danger" confirm={{ title: `Delete ${plan.name}?`, text: "Clients you sent it to keep their copy.", action: "Delete routine" }}>Delete routine</Submit>
      </form>
    </>
  );
}
