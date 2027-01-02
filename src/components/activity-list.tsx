import Link from "next/link";
import { timeAgo, type Activity } from "@/lib/coaching";
import { Avatar } from "./avatar";

export const NewDot = () => <span className="size-2.5 shrink-0 rounded-full bg-(--mark)"><span className="sr-only">New</span></span>;
export function ActivityList({ items, timeZone }: { items: Activity[]; timeZone: string }) {
  return (
    <ul className="panel divide-y divide-line">
      {items.map((a) => (
        <li key={a.id}>
          <Link href={`/workout/${a.workoutId}#comments`} className="flex items-start gap-3 px-edge py-4 transition hover:bg-raised">
            <Avatar name={a.person.name} image={a.person.image} />
            <span className="min-w-0 flex-1"><span className="block break-words"><span className="font-semibold">{a.person.name}</span> {a.text === null ? "liked" : "commented on"} {a.workoutName}</span>
              {a.text !== null && <span className="line-clamp-3 break-words text-muted">{a.text}</span>}<span className="block text-sm text-muted">{timeAgo(a.createdAt, timeZone)}</span></span>
            {a.isNew && <span className="flex h-6 items-center"><NewDot /></span>}
          </Link>
        </li>
      ))}
    </ul>
  );
}
