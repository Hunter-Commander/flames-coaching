import { AccountForms } from "@/components/account";
import { Credit } from "@/components/credit";
import { SettingsTop } from "@/components/settings-parts";
import { StopCoaching } from "~/components/coach-buttons";
import { getClients, requireCoach } from "~/lib/queries";

export const metadata = { title: "Settings" };

export default async function Settings() {
  const { user } = await requireCoach(), clients = await getClients(user.id);
  return (
    <>
      <h1>Settings</h1>
      <SettingsTop user={user} />
      <p className="panel p-edge text-sm text-muted">You can sign in to Barload with this account too. Your clients never see your own training.</p>
      <AccountForms alsoDeletes="your routines, your link to every client, and anything you logged in Barload" />
      {!clients.length && <StopCoaching />}
      <Credit />
    </>
  );
}
