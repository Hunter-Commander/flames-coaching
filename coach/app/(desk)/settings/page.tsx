import { AccountForms } from "@/components/account";
import { Credit } from "@/components/credit";
import { SettingsTop } from "@/components/settings-parts";
import { getSignInMethods } from "@/lib/auth";
import { timeAgo } from "@/lib/coaching";
import { getNotion } from "@/lib/notion";
import { getTimeZone } from "@/lib/queries";
import { PushSettings } from "~/components/alerts";
import { StopCoaching } from "~/components/coach-buttons";
import { NotionSettings } from "~/components/notion";
import { getClients, requireCoach } from "~/lib/queries";

export const metadata = { title: "Settings" };
/** Copying to Notion from here runs for up to 20 seconds at a time. */
export const maxDuration = 60;

export default async function Settings({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { user, profile } = await requireCoach();
  const [clients, methods, { error }, notion, tz] = await Promise.all([getClients(user.id), getSignInMethods(user.id), searchParams, getNotion(user.id), getTimeZone()]);
  return (
    <>
      <h1>Settings</h1>
      <SettingsTop user={user} googlePhoto={methods.googlePhoto} />
      <PushSettings userId={user.id} muted={profile.mutedAlerts} />
      <NotionSettings status={notion && { ...notion, synced: notion.syncedAt && timeAgo(notion.syncedAt, tz, true) }} />
      <p className="panel p-edge text-sm">You can sign in to Flames Coaching with this account too. Your clients never see your own training.</p>
      <AccountForms methods={methods} problem={error} alsoDeletes="your routines, your link to every client, and anything you logged in Flames Coaching" />
      {!clients.length && <StopCoaching />}
      <Credit />
    </>
  );
}
