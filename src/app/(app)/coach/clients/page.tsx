import Link from "next/link";
import { redirect } from "next/navigation";
import { ActivityList } from "@/components/activity-list";
import { Avatar } from "@/components/avatar";
import { InviteLink, MarkSeen } from "@/components/coach-buttons";
import { CoachTabs } from "@/components/coach-tabs";
import { FeedCard } from "@/components/feed-card";
import { Icon } from "@/components/icon";
import { requireUser } from "@/lib/auth";
import { getClients, getFeed, getMyCoach, getProfile, getReplies } from "@/lib/coach-queries";
import { needsCheckIn, timeAgo } from "@/lib/coaching";
import { getTimeZone, getWorkoutLines } from "@/lib/queries";

export const metadata = { title: "Clients" };

export default async function Clients({ searchParams }: { searchParams: Promise<{ before?: string }> }) {
  const user = await requireUser();
  const at = new Date(Number((await searchParams).before) || Number.NaN), before = Number.isNaN(at.getTime()) ? undefined : at;
  const [profile, coach, clients, tz] = await Promise.all([getProfile(user.id), getMyCoach(user.id), getClients(user.id), getTimeZone()]);
  if (!profile.coaching) redirect("/coach");
  const [feed, replies] = await Promise.all([getFeed(user.id, { before, seenAt: profile.clientsSeenAt }), before ? [] : getReplies(user.id, profile.clientsSeenAt)]);
  const lines = await getWorkoutLines(feed.items.map((i) => i.id));
  const order = [...clients].sort((a, b) => Number(needsCheckIn(b)) - Number(needsCheckIn(a)));
  return (
    <>
      <div className="flex items-center justify-between gap-3"><h1>{coach ? "Coach" : "Clients"}</h1>{clients.length > 0 && <Link href="/coach/invite" className="btn-quiet !min-h-11 !px-4"><Icon name="plus" className="size-5" />Add client</Link>}</div>
      {coach && <CoachTabs on="clients" />}
      {!clients.length && (
        <section className="panel flex flex-col gap-4 p-edge">
          <div><h2>Invite your first client</h2><p className="mt-1 text-muted">Send them your link. Once they join, their workouts show up here and you can send them routines.</p></div>
          <InviteLink code={profile.code} />
          <Link href="/coach/invite" className="link self-start text-sm">More options</Link>
        </section>
      )}
      {!before && clients.length > 0 && (
        <section aria-label="Your clients" className="flex flex-col gap-3">
          {coach && <h2>Your clients</h2>}
          <ul className="panel divide-y divide-line">
            {order.map((c) => (
              <li key={c.id}>
                <Link href={`/coach/clients/${c.id}`} className="flex items-center gap-3 px-edge py-4 transition hover:bg-raised">
                  <Avatar name={c.name} />
                  <span className="min-w-0 flex-1"><span className="block break-words font-semibold">{c.name}</span><span className="block text-sm text-muted">{c.last ? <>Trained <span className="whitespace-nowrap">{timeAgo(c.last, tz, true)}</span></> : "No workouts yet"}</span></span>
                  {needsCheckIn(c) ? <span className="shrink-0 rounded-full border border-muted px-3 py-1 text-sm font-medium">Check in</span>
                    : <span className="shrink-0 text-right text-sm text-muted"><span className="figure block text-2xl text-ink">{c.week}</span>this week</span>}
                  <Icon name="next" className="size-5 text-muted" />
                </Link>
              </li>
            ))}
          </ul>
          {order.some((c) => needsCheckIn(c)) && <p className="text-sm text-muted">“Check in” means no workout for a week or more.</p>}
          <Link href="/coach/assign" className="btn-primary">Assign a routine</Link>
        </section>
      )}
      {replies.length > 0 && <section aria-label="Comments from clients" className="flex flex-col gap-3"><h2>Comments from clients</h2><ActivityList items={replies} timeZone={tz} /></section>}
      {clients.length > 0 && (
        <section aria-label="Latest workouts" className="flex flex-col gap-3">
          <h2>Latest workouts</h2>
          {feed.items.length ? <div className="grid items-start gap-3 md:grid-cols-2">{feed.items.map((i) => <FeedCard key={i.id} item={i} lines={lines[i.id] ?? []} unit={user.unit} timeZone={tz} />)}</div>
            : <p className="panel p-edge text-muted">{before ? "Nothing older than this." : "Your clients haven't finished a workout yet."}</p>}
          <div className="flex gap-2">
            {before && <Link className="btn-quiet" href="/coach/clients">Newest</Link>}
            {feed.more && <Link className="btn-quiet" href={`/coach/clients?before=${feed.more.getTime()}`}>Older</Link>}
          </div>
        </section>
      )}
      {!before && <MarkSeen list="clients" />}
    </>
  );
}
