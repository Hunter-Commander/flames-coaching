import Link from "next/link";
import { AccountForms } from "@/components/account";
import { Credit } from "@/components/credit";
import { FeedbackSwitches } from "@/components/feedback";
import { SettingsTop } from "@/components/settings-parts";
import { getSignInMethods, requireUser } from "@/lib/auth";

export const metadata = { title: "Settings" };

export default async function Settings({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const user = await requireUser();
  const [methods, { error }] = await Promise.all([getSignInMethods(user.id), searchParams]);
  return <><h1>Settings</h1><SettingsTop user={user} googlePhoto={methods.googlePhoto} /><section aria-label="About you" className="panel flex flex-wrap items-center justify-between gap-4 p-edge"><div className="min-w-0 flex-1 basis-56"><h2>About you</h2><p className="text-sm text-muted">Your height, weight, activity and goal, and the nutrition plan made from them.</p></div><Link href="/welcome" className="btn-quiet">Change</Link></section><section aria-label="Sound and vibration" className="panel flex flex-col gap-4 p-edge"><h2>Sound and vibration</h2><FeedbackSwitches /></section><AccountForms methods={methods} problem={error} /><Credit /></>;
}
