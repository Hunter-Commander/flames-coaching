import Link from "next/link";
import { redirect } from "next/navigation";
import { InviteLink, StopCoaching } from "@/components/coach-buttons";
import { requireUser } from "@/lib/auth";
import { getClients, getProfile } from "@/lib/coach-queries";

export const metadata = { title: "Add a client" };

export default async function InviteClient() {
  const user = await requireUser();
  const [profile, clients] = await Promise.all([getProfile(user.id), getClients(user.id)]);
  if (!profile.coaching) redirect("/coach");
  return (
    <>
      <div><Link href="/coach/clients" className="text-muted hover:underline">Clients</Link><h1>Add a client</h1></div>
      <section className="panel flex flex-col gap-4 p-5 sm:p-6"><p className="text-muted">Send this link to your client. They create an account if they need one, then join you.</p><InviteLink code={profile.code} /></section>
      <section className="panel p-5 sm:p-6"><h2>What you&apos;ll see</h2><p className="mt-1 text-muted">Their finished workouts, except ones they hide. Food and body weight only if they turn that on. They never see your own training.</p></section>
      {!clients.length && <StopCoaching />}
    </>
  );
}
