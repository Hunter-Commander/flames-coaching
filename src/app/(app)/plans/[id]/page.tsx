import { Back } from "@/components/back";
import { notFound } from "next/navigation";
import { PlanEditor } from "@/components/plan-editor";
import { Submit } from "@/components/submit";
import { deletePlan } from "@/lib/actions";
import { requireUser } from "@/lib/auth";
import { summaryOf } from "@/lib/exercises";
import { getMyCoach } from "@/lib/coach-queries";
import { dayKey, getPlan, getTimeZone, getUnits } from "@/lib/queries";
import { setsOf } from "@/lib/plan-sets";
import { scheduleOf } from "@/lib/schedule";

export const metadata = { title: "Edit routine" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const plan = await getPlan(user.id, (await params).id);
  if (!plan) notFound();
  const [coach, tz, units] = await Promise.all([getMyCoach(user.id), getTimeZone(), getUnits(user.id)]);
  return (
    <>
      <div><Back href="/plans">Workout builder</Back><h1>Edit routine</h1></div>
      <PlanEditor owner={user.id} unit={user.unit} units={units} id={plan.id} name={plan.name} schedule={scheduleOf(plan)} today={dayKey(new Date(), tz)} coach={coach && plan.coachId === coach.id ? coach.name : undefined} items={plan.exercises.map((e) => ({
        exercise: summaryOf(e.slug), sets: setsOf(e), linked: e.linked,
      }))} />
      <form action={deletePlan.bind(null, plan.id)}>
        <Submit className="btn-text !px-0 !text-danger" confirm={{ title: `Delete ${plan.name}?`, text: "Your past workouts stay in your history.", action: "Delete routine" }}>Delete routine</Submit>
      </form>
    </>
  );
}
