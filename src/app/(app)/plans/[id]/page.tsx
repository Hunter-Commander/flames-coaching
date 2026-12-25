import { notFound } from "next/navigation";
import { PlanEditor } from "@/components/plan-editor";
import { Submit } from "@/components/submit";
import { deletePlan } from "@/lib/actions";
import { requireUser } from "@/lib/auth";
import { summaryOf } from "@/lib/exercises";
import { getPlan } from "@/lib/queries";

export const metadata = { title: "Edit plan" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const plan = await getPlan(user.id, (await params).id);
  if (!plan) notFound();
  return (
    <>
      <h1>Edit plan</h1>
      <PlanEditor id={plan.id} name={plan.name} items={plan.exercises.map((e) => ({
        exercise: summaryOf(e.slug), sets: e.sets, reps: e.reps, restSeconds: e.restSeconds,
      }))} />
      <form action={deletePlan.bind(null, plan.id)}>
        <Submit className="btn-text !px-0 !text-danger" confirm={{ title: `Delete ${plan.name}?`, text: "Your past workouts stay in your history.", action: "Delete plan" }}>Delete plan</Submit>
      </form>
    </>
  );
}
