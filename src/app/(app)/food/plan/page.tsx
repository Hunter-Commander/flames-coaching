import { cookies } from "next/headers";
import Link from "next/link";
import { Back } from "@/components/back";
import { EatingForm } from "@/components/eating-form";
import { MealPlan } from "@/components/meal-plan";
import { SideButton } from "@/components/side-button";
import { requireUser } from "@/lib/auth";
import { getMyCoach } from "@/lib/coach-queries";
import { avoidText, dietName } from "@/lib/diet";
import { isDay } from "@/lib/food";
import { getEntries, getTargets } from "@/lib/food-queries";
import { ADULT } from "@/lib/intake";
import { getEating, getIntake } from "@/lib/intake-queries";
import { planDay } from "@/lib/meal-plan";
import { readPicks } from "@/lib/picks";
import { dayKey, getTimeZone } from "@/lib/queries";
import { addDays } from "@/lib/stats";

export const metadata = { title: "Meal plan" };
type Props = { searchParams: Promise<{ day?: string; edit?: string }> };

export default async function MealPlanPage({ searchParams }: Props) {
  const user = await requireUser(), query = await searchParams, today = dayKey(new Date(), await getTimeZone());
  const day = query.day && isDay(query.day) ? query.day : today;
  const [target, eating, { details }, coach, entries] = await Promise.all([getTargets(user.id), getEating(user.id), getIntake(user.id), getMyCoach(user.id), getEntries(user.id, day)]);
  const go = (d: string) => (d === today ? "/food/plan" : `/food/plan?day=${d}`), back = day === today ? "/food" : `/food?day=${day}`;
  const top = (title: string) => <div><Back href={back}>Food</Back><h1>{title}</h1></div>;

  if (details && details.age < ADULT) return <>{top("Meal plan")}<p className="panel p-edge">Meal plans here are only for adults. While you&apos;re growing, ask a parent, doctor or your coach about food.</p></>;
  if (!target) return (
    <>
      {top("Meal plan")}
      <section className="panel flex flex-col gap-4 p-edge"><p>The plan is sized to your daily targets, so set those first.</p><Link href={details ? "/food/targets" : "/welcome"} className="btn-primary">{details ? "Set daily targets" : "Work out my targets"}</Link></section>
    </>
  );
  if (!eating || query.edit) return <>{top(eating ? "What you eat" : "Meal plan")}<EatingForm now={eating} next={go(day)} coach={details?.share ? coach?.name : undefined} /></>;

  const goal = { kcal: target.kcal, protein: target.protein, carbs: target.carbs, fat: target.fat };
  const plan = planDay(goal, eating, day, readPicks((await cookies()).get("meals")?.value, day));
  const title = day === today ? "Today's meals" : day === addDays(today, 1) ? "Tomorrow's meals" : new Date(`${day}T12:00:00Z`).toLocaleDateString("en", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
  return (
    <>
      <div>
        <Back href={back}>Food</Back>
        <div className="flex items-center justify-between gap-3"><h1>{title}</h1>
          <div className="-mr-1.5 flex shrink-0 gap-2"><SideButton href={go(addDays(day, -1))} label="Day before" side="left" /><SideButton href={go(addDays(day, 1))} label="Day after" side="right" /></div></div>
      </div>
      <MealPlan key={`${day} ${eating.diet} ${eating.avoid}`} day={day} plan={plan} goal={goal} logged={entries.map((e) => `${e.meal} ${e.foodKey}`)} />
      <section aria-label="What you eat" className="panel flex items-center gap-3 p-edge">
        <div className="min-w-0 flex-1"><h2>{dietName(eating.diet)}</h2><p className="text-sm text-muted">{eating.avoid.length ? `Leaves out: ${avoidText(eating.avoid)}` : "No allergies set"}</p></div>
        <Link href={`${go(day)}${day === today ? "?" : "&"}edit=1`} className="btn-quiet">Change</Link>
      </section>
      <p className="text-sm">Allergies: always read the label. Packaged foods can hold or touch things this plan can&apos;t know about. The plan is an estimate, not medical advice.</p>
    </>
  );
}
