import { AccountForms } from "@/components/account";
import { Credit } from "@/components/credit";
import { SettingsTop } from "@/components/settings-parts";
import { getSignInMethods, requireUser } from "@/lib/auth";

export const metadata = { title: "Settings" };

export default async function Settings({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const user = await requireUser();
  const [methods, { error }] = await Promise.all([getSignInMethods(user.id), searchParams]);
  return <><h1>Settings</h1><SettingsTop user={user} /><AccountForms methods={methods} problem={error} /><Credit /></>;
}
