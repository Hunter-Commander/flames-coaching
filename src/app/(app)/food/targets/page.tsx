import Link from "next/link";
import { TargetsForm } from "@/components/targets-form";
import { requireUser } from "@/lib/auth";
import { getTargets } from "@/lib/food-queries";
import { getBodyWeights } from "@/lib/queries";

export const metadata = { title: "Daily targets" };

export default async function Targets() {
  const user = await requireUser();
  const [target, weights] = await Promise.all([getTargets(user.id), getBodyWeights(user.id)]);
  return (
    <>
      <div><Link href="/food" className="text-muted hover:underline">Food</Link><h1>Daily targets</h1></div>
      <TargetsForm unit={user.unit} weight={weights.at(-1)?.weight} current={target && { kcal: target.kcal, protein: target.protein, carbs: target.carbs, fat: target.fat }} />
    </>
  );
}
