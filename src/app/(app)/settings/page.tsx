import { AccountForms } from "@/components/account";
import { Credit } from "@/components/credit";
import { SettingsTop } from "@/components/settings-parts";
import { requireUser } from "@/lib/auth";

export const metadata = { title: "Settings" };

export default async function Settings() {
  const user = await requireUser();
  return <><h1>Settings</h1><SettingsTop user={user} /><AccountForms /><Credit /></>;
}
