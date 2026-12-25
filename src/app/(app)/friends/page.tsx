import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { FeedCard } from "@/components/feed-card";
import { InviteLink, MarkSeen, RequestRow } from "@/components/friend-buttons";
import { Icon } from "@/components/icon";
import { requireUser } from "@/lib/auth";
import { getActivity, getFeed, getPeople, getProfile } from "@/lib/friend-queries";
import { timeAgo } from "@/lib/friends";
import { getTimeZone, getWorkoutLines } from "@/lib/queries";

export const metadata = { title: "Friends" };

export default async function Friends({ searchParams }: { searchParams: Promise<{ before?: string; who?: string }> }) {
  const user = await requireUser(), q = await searchParams;
  const at = new Date(Number(q.before) || Number.NaN), before = Number.isNaN(at.getTime()) ? undefined : at;
  const [people, profile, tz] = await Promise.all([getPeople(user.id), getProfile(user.id), getTimeZone()]);
  const who = people.friends.find((p) => p.id === q.who);
  const [feed, activity] = await Promise.all([
    people.friends.length ? getFeed(user.id, { before, who: who?.id }) : { items: [], more: null },
    before || who ? [] : getActivity(user.id, profile.seenAt),
  ]);
  const lines = await getWorkoutLines(feed.items.map((i) => i.id));
  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">{who && <Link href="/friends" className="text-muted hover:underline">Friends</Link>}<h1 className="break-words">{who ? who.name : "Friends"}</h1></div>
        {!who && people.friends.length > 0 && <Link href="/friends/people" className="btn-quiet !min-h-11 !px-4"><Icon name="plus" className="size-5" />Add</Link>}
      </div>
      {!who && !before && people.received.length > 0 && (
        <section aria-label="Requests" className="flex flex-col gap-3"><h2>Requests</h2><ul className="panel divide-y divide-line">{people.received.map((p) => <RequestRow key={p.id} person={p} />)}</ul></section>
      )}
      {!people.friends.length && (
        <section className="panel flex flex-col gap-4 p-5 sm:p-6">
          <div><h2>Train with friends</h2><p className="mt-1 text-muted">See each other&apos;s finished workouts, like them and comment. Send your link to someone you train with.</p></div>
          <InviteLink code={profile.code} />
          <p className="text-sm text-muted">Friends never see your food, body weight or notes. <Link href="/friends/people" className="link">Sharing options</Link></p>
        </section>
      )}
      {activity.length > 0 && (
        <section aria-label="Activity" className="flex flex-col gap-3">
          <h2>On your workouts</h2>
          <ul className="panel divide-y divide-line">
            {activity.map((a) => (
              <li key={a.id}>
                <Link href={`/workout/${a.workoutId}#comments`} className="flex items-center gap-3 p-4 transition hover:bg-raised">
                  <Avatar name={a.person.name} className="size-9 text-sm" />
                  <span className="min-w-0 flex-1"><span className="block break-words"><span className="font-semibold">{a.person.name}</span> {a.text === null ? "liked" : "commented on"} {a.workoutName}</span>
                    {a.text !== null && <span className="line-clamp-2 break-words text-muted">{a.text}</span>}<span className="block text-sm text-muted">{timeAgo(a.createdAt, tz)}</span></span>
                  {a.isNew && <span className="size-2.5 shrink-0 rounded-full bg-(--mark)"><span className="sr-only">New</span></span>}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {people.friends.length > 0 && (
        <section aria-label="Feed" className="flex flex-col gap-3">
          {!who && !before && activity.length > 0 && <h2>Latest workouts</h2>}
          {feed.items.length ? <div className="grid items-start gap-3 md:grid-cols-2">{feed.items.map((i) => <FeedCard key={i.id} item={i} me={user.id} lines={lines[i.id] ?? []} unit={user.unit} timeZone={tz} />)}</div>
            : <p className="panel p-5 text-muted">{before ? "Nothing older than this." : who ? `${who.name} has no workouts to show yet.` : "No finished workouts yet. Yours and your friends' will show up here."}</p>}
          <div className="flex gap-2">
            {before && <Link className="btn-quiet" href={who ? `/friends?who=${who.id}` : "/friends"}>Newest</Link>}
            {feed.more && <Link className="btn-quiet" href={`/friends?${who ? `who=${who.id}&` : ""}before=${feed.more.getTime()}`}>Older</Link>}
          </div>
        </section>
      )}
      {!who && !before && <MarkSeen />}
    </>
  );
}
