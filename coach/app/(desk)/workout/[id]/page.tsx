import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/avatar";
import { Comments } from "@/components/reactions";
import { WorkoutReport } from "@/components/workout-report";
import { getAlerts } from "@/lib/alert-queries";
import { timeAgo } from "@/lib/coaching";
import { getTimeZone } from "@/lib/queries";
import { SeeTarget } from "~/components/alerts";
import { LikeButton } from "~/components/like-button";
import { commentOnClient } from "~/lib/actions";
import { getClient, getClientWorkout, getReactions, requireCoach } from "~/lib/queries";

export const metadata = { title: "Workout" };

export default async function ClientWorkout({ params }: { params: Promise<{ id: string }> }) {
  const { user } = await requireCoach(), w = await getClientWorkout(user.id, (await params).id);
  const client = w && await getClient(user.id, w.owner.id);
  if (!w || !client) notFound();
  const tz = await getTimeZone(), [alerts, reactions] = await Promise.all([getAlerts(user.id, tz), getReactions(w.id, { me: user.id, since: client.since })]);
  return (
    <>
      <WorkoutReport w={w} unit={user.unit}
        top={<Link href={`/clients/${client.id}`} className="mb-5 flex items-center gap-3 font-semibold hover:underline"><Avatar name={client.name} image={client.image} /><span className="min-w-0 break-words">{client.name}</span></Link>}
        foot={<div className="-mx-3 -mb-2 mt-3 flex flex-wrap items-center gap-1"><LikeButton id={w.id} name={w.name} liked={reactions.likes.length > 0} /></div>} />
      <section id="comments" aria-label="Comments" className="panel scroll-mt-4 p-edge">
        <h2 className="mb-4">Comments</h2>
        <Comments id={w.id} canPost post={commentOnClient} hint={`Only you and ${client.name} can see comments.`}
          comments={reactions.comments.map((c) => ({ id: c.id, person: c.person, text: c.text, when: timeAgo(c.createdAt, tz), canDelete: c.person.id === user.id }))} />
      </section>
      {alerts.some((a) => a.unread && a.ref === w.id) && <SeeTarget target={`w:${w.id}`} />}
    </>
  );
}
