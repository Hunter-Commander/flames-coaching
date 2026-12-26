import { TimeZone } from "@/components/time-zone";
import { Welcome } from "@/components/welcome";
import { requireUser } from "@/lib/auth";
import { getMyCoach } from "@/lib/coach-queries";
import { getTargets } from "@/lib/food-queries";
import { getIntake } from "@/lib/intake-queries";
import { getBodyWeights, getTimeZone } from "@/lib/queries";

export const metadata = { title: "About you" };

export default async function Page() {
  const user = await requireUser();
  const [{ details }, weights, coach, tz, target] = await Promise.all([getIntake(user.id), getBodyWeights(user.id), getMyCoach(user.id), getTimeZone(), getTargets(user.id)]);
  return <><Welcome name={user.name} unit={user.unit} details={details} weight={weights.at(-1)?.weight ?? details?.kg} coach={coach?.name} replaces={!!target && !(coach && target.coachId === coach.id)} /><TimeZone current={tz} /></>;
}
