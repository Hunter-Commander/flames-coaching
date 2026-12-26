import { Back } from "@/components/back";
import { PlanEditor } from "@/components/plan-editor";
import { requireUser } from "@/lib/auth";
import { dayKey, getTimeZone, getUnits } from "@/lib/queries";
export const metadata = { title: "New routine" };
export default async function Page() {
  const user = await requireUser();
  return <><div><Back href="/plans">Workout builder</Back><h1>New routine</h1></div><PlanEditor owner={user.id} unit={user.unit} units={await getUnits(user.id)} id={null} name="" items={[]} today={dayKey(new Date(), await getTimeZone())} /></>;
}
