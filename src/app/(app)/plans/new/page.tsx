import Link from "next/link";
import { PlanEditor } from "@/components/plan-editor";
import { dayKey, getTimeZone } from "@/lib/queries";
export const metadata = { title: "New routine" };
export default async function Page() {
  return <><div><Link href="/plans" className="text-muted hover:underline">Workout builder</Link><h1>New routine</h1></div><PlanEditor id={null} name="" items={[]} today={dayKey(new Date(), await getTimeZone())} /></>;
}
