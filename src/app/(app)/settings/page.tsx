import { AccountForms } from "@/components/account";
import { Credit } from "@/components/credit";
import { FeedbackSwitches } from "@/components/feedback";
import { SettingsTop } from "@/components/settings-parts";
import { getSignInMethods, requireUser } from "@/lib/auth";

export const metadata = { title: "Settings" };

export default async function Settings({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const user = await requireUser();
  const [methods, { error }] = await Promise.all([getSignInMethods(user.id), searchParams]);
  return <><h1>Settings</h1><SettingsTop user={user} /><section aria-label="Sound and vibration" className="panel flex flex-col gap-4 p-edge"><h2>Sound and vibration</h2><FeedbackSwitches /></section><AccountForms methods={methods} problem={error} /><Credit /></>;
}
