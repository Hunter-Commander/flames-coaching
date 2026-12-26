import { Back } from "@/components/back";
import { PlanEditor } from "@/components/plan-editor";
import { requireCoach } from "~/lib/queries";
import { dayKey, getTimeZone } from "@/lib/queries";

export const metadata = { title: "New routine" };

export default async function Page() {
  const { user } = await requireCoach();
  return <><div><Back href="/plans">Routines</Back><h1>New routine</h1></div><PlanEditor owner={user.id} unit={user.unit} forClients id={null} name="" items={[]} today={dayKey(new Date(), await getTimeZone())} /></>;
}
