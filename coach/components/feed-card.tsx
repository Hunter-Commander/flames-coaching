import Link from "next/link";
import { NewDot } from "@/components/activity-list";
import { Avatar } from "@/components/avatar";
import { Icon } from "@/components/icon";
import { WorkoutBody } from "@/components/workout-card";
import { timeAgo } from "@/lib/coaching";
import type { Unit } from "@/lib/units";
import type { FeedItem } from "~/lib/clients";
import { LikeButton } from "./like-button";

export function FeedCard({ item, lines, unit, timeZone }: { item: FeedItem; lines: { slug: string; sets: number }[]; unit: Unit; timeZone: string }) {
  return (
    <article className="panel overflow-hidden" aria-label={`${item.name}, ${item.owner.name}`}>
      <Link href={`/workout/${item.id}`} className="block px-edge pb-4 pt-5 transition hover:bg-raised">
        <span className="flex items-center gap-3">
          <Avatar name={item.owner.name} image={item.owner.image} />
          <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{item.owner.name}</span><span className="block text-sm text-muted">{timeAgo(item.finishedAt, timeZone)}</span></span>
          {item.isNew && <NewDot />}
        </span>
        <span className="mt-4 block text-xl font-semibold">{item.name}</span>
        {item.records > 0 && <span className="mt-1.5 flex items-center gap-1.5 font-medium text-gold"><Icon name="trophy" className="size-5" />{item.records === 1 ? "1 personal best" : `${item.records} personal bests`}</span>}
        <WorkoutBody workout={item} lines={lines} unit={unit} />
      </Link>
      <div className="flex flex-wrap items-center gap-1 border-t border-line px-3 py-2">
        <LikeButton id={item.id} name={item.name} liked={item.liked} />
        <Link href={`/workout/${item.id}#comments`} aria-label={`Comments on ${item.name}`} className="flex min-h-11 items-center gap-2 rounded-full px-3 font-medium text-muted transition hover:bg-raised"><Icon name="comment" className="size-5.5" /><span className="tabular-nums">{item.comments || "Comment"}</span></Link>
      </div>
    </article>
  );
}
