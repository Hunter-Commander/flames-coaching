import Link from "next/link";
import { NewDot } from "@/components/activity-list";
import { Avatar } from "@/components/avatar";
import { getAlerts } from "@/lib/alert-queries";
import { alertPath, alertText, isTodo, type Alert } from "@/lib/alerts";
import { timeAgo } from "@/lib/coaching";
import { dayKey, getTimeZone } from "@/lib/queries";
import { PushOffer, SeeAlerts } from "~/components/alerts";
import { requireCoach } from "~/lib/queries";

export const metadata = { title: "Notifications" };

export default async function Notifications() {
  const { user } = await requireCoach(), tz = await getTimeZone(), now = Date.now(), today = dayKey(new Date(now), tz);
  const all = await getAlerts(user.id, tz), todo = all.filter(isTodo), rest = all.filter((a) => !isTodo(a));
  const groups = [
    { title: "Waiting for you", items: todo },
    { title: "Today", items: rest.filter((a) => dayKey(a.at, tz) === today) },
    { title: "Earlier", items: rest.filter((a) => dayKey(a.at, tz) !== today) },
  ].filter((g) => g.items.length);
  const row = (a: Alert) => {
    const { title, detail } = alertText(a, today), href = alertPath(a);
    const inside = (
      <>
        <Avatar name={a.person.name} image={a.person.image} />
        <span className="min-w-0 flex-1"><span className={`block break-words ${a.unread ? "font-semibold" : ""}`}>{title}</span>
          {detail && <span className="line-clamp-3 break-words text-muted">{detail}</span>}
          {a.kind !== "quiet" && a.kind !== "ending" && <span className="block text-sm text-muted">{timeAgo(a.at, tz)}</span>}</span>
        {a.unread && <span className="flex h-6 items-center"><NewDot /></span>}
      </>
    );
    return <li key={a.id}>{href ? <Link href={href} className="flex items-start gap-3 px-edge py-4 transition hover:bg-raised">{inside}</Link> : <div className="flex items-start gap-3 px-edge py-4">{inside}</div>}</li>;
  };
  return (
    <>
      <div className="flex items-center justify-between gap-3"><h1>Notifications</h1><Link href="/settings#notifications" className="btn-quiet !min-h-11 !px-5">Settings</Link></div>
      <PushOffer userId={user.id} />
      {groups.map((g) => <section key={g.title} aria-label={g.title} className="flex flex-col gap-3"><h2>{g.title}</h2><ul className="panel divide-y divide-line">{g.items.map(row)}</ul></section>)}
      {!all.length && <p className="panel p-edge text-muted">Nothing in the last two weeks. Check-ins, comments, finished workouts and new clients show up here.</p>}
      <SeeAlerts upTo={now} />
    </>
  );
}
