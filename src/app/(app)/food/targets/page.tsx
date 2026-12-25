import { Back } from "@/components/back";
import { TargetsForm } from "@/components/targets-form";
import { requireUser } from "@/lib/auth";
import { getMyCoach } from "@/lib/coach-queries";
import { getTargets } from "@/lib/food-queries";
import { getBodyWeights } from "@/lib/queries";

export const metadata = { title: "Daily targets" };

export default async function Targets() {
  const user = await requireUser();
  const [target, weights, coach] = await Promise.all([getTargets(user.id), getBodyWeights(user.id), getMyCoach(user.id)]);
  return (
    <>
      <div><Back href="/food">Food</Back><h1>Daily targets</h1></div>
      <TargetsForm coach={target?.coachId && target.coachId === coach?.id ? coach.name : undefined} unit={user.unit} weight={weights.at(-1)?.weight} current={target && { kcal: target.kcal, protein: target.protein, carbs: target.carbs, fat: target.fat }} />
    </>
  );
}
