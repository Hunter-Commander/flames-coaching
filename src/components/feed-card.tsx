import Link from "next/link";
import { timeAgo, type FeedItem } from "@/lib/friends";
import type { Unit } from "@/lib/units";
import { Avatar } from "./avatar";
import { Icon } from "./icon";
import { LikeButton } from "./reactions";
import { WorkoutBody } from "./workout-card";

export function FeedCard({ item, me, lines, unit, timeZone }: { item: FeedItem; me: string; lines: { slug: string; sets: number }[]; unit: Unit; timeZone: string }) {
  const mine = item.owner.id === me;
  return (
    <article className="panel overflow-hidden" aria-label={`${item.name}, ${mine ? "you" : item.owner.name}`}>
      <Link href={`/workout/${item.id}`} className="block p-5 pb-4 transition hover:bg-raised">
        <span className="flex items-center gap-3">
          <Avatar name={item.owner.name} />
          <span className="min-w-0"><span className="block truncate font-semibold">{mine ? "You" : item.owner.name}</span><span className="block text-sm text-muted">{timeAgo(item.finishedAt, timeZone)}{item.hidden && ", only you can see this"}</span></span>
        </span>
        <span className="mt-4 block text-xl font-semibold">{item.name}</span>
        {item.records > 0 && <span className="mt-1.5 flex items-center gap-1.5 font-medium text-gold"><Icon name="trophy" className="size-5" />{item.records === 1 ? "1 personal best" : `${item.records} personal bests`}</span>}
        <WorkoutBody workout={item} lines={lines} unit={unit} />
      </Link>
      <div className="flex flex-wrap items-center gap-1 border-t border-line px-2 py-1">
        <LikeButton id={item.id} name={item.name} liked={item.liked} likes={item.likes} />
        <Link href={`/workout/${item.id}#comments`} aria-label={`Comments on ${item.name}`} className="flex min-h-11 items-center gap-2 rounded-full px-3 font-medium text-muted transition hover:bg-raised"><Icon name="comment" className="size-5.5" /><span className="tabular-nums">{item.comments || "Comment"}</span></Link>
      </div>
    </article>
  );
}
