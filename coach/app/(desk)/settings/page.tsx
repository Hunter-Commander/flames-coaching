import { AccountForms } from "@/components/account";
import { Credit } from "@/components/credit";
import { SettingsTop } from "@/components/settings-parts";
import { getSignInMethods } from "@/lib/auth";
import { PushSettings } from "~/components/alerts";
import { StopCoaching } from "~/components/coach-buttons";
import { getClients, requireCoach } from "~/lib/queries";

export const metadata = { title: "Settings" };

export default async function Settings({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { user, profile } = await requireCoach();
  const [clients, methods, { error }] = await Promise.all([getClients(user.id), getSignInMethods(user.id), searchParams]);
  return (
    <>
      <h1>Settings</h1>
      <SettingsTop user={user} />
      <PushSettings userId={user.id} muted={profile.mutedAlerts} />
      <p className="panel p-edge text-sm">You can sign in to Flames Coaching with this account too. Your clients never see your own training.</p>
      <AccountForms methods={methods} problem={error} alsoDeletes="your routines, your link to every client, and anything you logged in Flames Coaching" />
      {!clients.length && <StopCoaching />}
      <Credit />
    </>
  );
}
