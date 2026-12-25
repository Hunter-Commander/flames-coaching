import Link from "next/link";
import { notFound } from "next/navigation";
import { PlanEditor } from "@/components/plan-editor";
import { Submit } from "@/components/submit";
import { deletePlan } from "@/lib/actions";
import { requireUser } from "@/lib/auth";
import { summaryOf } from "@/lib/exercises";
import { getMyCoach } from "@/lib/coach-queries";
import { dayKey, getPlan, getTimeZone } from "@/lib/queries";
import { scheduleOf } from "@/lib/schedule";

export const metadata = { title: "Edit routine" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const plan = await getPlan(user.id, (await params).id);
  if (!plan) notFound();
  const [coach, tz] = await Promise.all([getMyCoach(user.id), getTimeZone()]);
  return (
    <>
      <div><Link href="/plans" className="text-muted hover:underline">Workout builder</Link><h1>Edit routine</h1></div>
      <PlanEditor id={plan.id} name={plan.name} schedule={scheduleOf(plan)} today={dayKey(new Date(), tz)} coach={coach && plan.coachId === coach.id ? coach.name : undefined} items={plan.exercises.map((e) => ({
        exercise: summaryOf(e.slug), sets: e.sets, reps: e.reps, restSeconds: e.restSeconds,
      }))} />
      <form action={deletePlan.bind(null, plan.id)}>
        <Submit className="btn-text !px-0 !text-danger" confirm={{ title: `Delete ${plan.name}?`, text: "Your past workouts stay in your history.", action: "Delete routine" }}>Delete routine</Submit>
      </form>
    </>
  );
}
