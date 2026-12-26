import { Back } from "@/components/back";
import { InviteLink } from "~/components/coach-buttons";
import { inviteUrl } from "~/lib/client-app";
import { requireCoach } from "~/lib/queries";

export const metadata = { title: "Add a client" };

export default async function InviteClient() {
  const { profile } = await requireCoach();
  return (
    <>
      <div><Back href="/clients">Clients</Back><h1>Add a client</h1></div>
      <section className="panel flex flex-col gap-4 p-edge"><p className="text-muted">Send this link to your client. It opens Flames Coaching, where they create an account if they need one, then join you.</p><InviteLink url={inviteUrl(profile.code)} /></section>
      <section className="panel p-edge"><h2>What you&apos;ll see</h2><p className="mt-1 text-muted">Their finished workouts, except ones they hide. Food and body weight only if they turn that on. They never see your own training.</p></section>
    </>
  );
}
