import Link from "next/link";
import { Back } from "@/components/back";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/avatar";
import { ClientTargets, RemoveClient, TakeBack } from "~/components/coach-buttons";
import { CheckInAnswer } from "~/components/check-in-answer";
import { FeedCard } from "~/components/feed-card";
import { CheckInView } from "@/components/check-in-view";
import { Icon } from "@/components/icon";
import { ProgressChart } from "@/components/progress-chart";
import { ScheduleLine } from "@/components/schedule-line";
import { Stat } from "@/components/stat";
import { getClient, getClientDetails, getClients, getFeed, getSentCheckIns, getSentRoutines, requireCoach } from "~/lib/queries";
import { adviceText, stillFits } from "@/lib/check-in";
import { timeAgo } from "@/lib/coaching";
import { avoidText, dietName } from "@/lib/diet";
import { activities, whole } from "@/lib/food";
import { getFoodDays, getTargets } from "@/lib/food-queries";
import { dayKey, formatDate, getBodyWeights, getTimeZone, getWorkoutLines } from "@/lib/queries";
import { plural, scheduleOf } from "@/lib/schedule";
import { addDays } from "@/lib/stats";
import { goals, heightText, planFor } from "@/lib/intake";
import { fromKg } from "@/lib/units";

export const metadata = { title: "Client" };
const show = (day: string, o: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" }) => new Date(`${day}T12:00:00Z`).toLocaleDateString("en", { ...o, timeZone: "UTC" });

export default async function ClientPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ before?: string }> }) {
  const { user } = await requireCoach(), { id } = await params;
  const client = await getClient(user.id, id);
  if (!client) notFound();
  const at = new Date(Number((await searchParams).before) || Number.NaN), before = Number.isNaN(at.getTime()) ? undefined : at;
  const tz = await getTimeZone(), today = dayKey(new Date(), tz);
  const [clients, sent, feed, weights, food, target, about, checkIns] = await Promise.all([
    getClients(user.id), getSentRoutines(user.id, client.id), getFeed(user.id, { who: client.id, before }),
    // Read only when the client has turned these on.
    client.shareWeight ? getBodyWeights(client.id) : null, client.shareFood ? getFoodDays(client.id, addDays(today, -6), today) : null, client.shareFood ? getTargets(client.id) : null, getClientDetails(user.id, client.id), getSentCheckIns(user.id, client.id),
  ]);
  const [latest, ...earlier] = checkIns, change = latest && !latest.decision && stillFits(latest.advice, target) ? { from: latest.advice.at.kcal, to: latest.advice.to.kcal } : null;
  const plan = about.details && planFor(about.details);
  const lines = await getWorkoutLines(feed.items.map((i) => i.id));
  const now = clients.find((c) => c.id === client.id);
  const days = (food ?? []).filter((d) => d.kcal).sort((a, b) => (a.day < b.day ? 1 : -1));
  const mean = (k: "kcal" | "protein") => days.reduce((n, d) => n + d[k], 0) / days.length;
  const off = new Intl.ListFormat("en", { type: "disjunction" }).format([!client.shareFood && "food", !client.shareWeight && "body weight", about.hidden && "their details"].filter((x) => x !== false));
  return (
    <>
      <div className="flex items-center gap-4"><Avatar name={client.name} className="size-14 text-xl" /><div className="min-w-0"><Back href="/clients">Clients</Back><h1 className="break-words">{client.name}</h1></div></div>
      {!before && (
        <>
          <dl className="stage grid grid-cols-2 divide-x divide-line py-4 text-center">
            <div><dd className="figure text-3xl">{now?.week ?? 0}</dd><dt className="mt-1 text-sm text-muted">Workouts, last 7 days</dt></div>
            <div><dd className="figure text-3xl">{now?.last ? timeAgo(now.last, tz) : "None yet"}</dd><dt className="mt-1 text-sm text-muted">Last workout</dt></div>
          </dl>
          {latest && (
            <section aria-label="Weekly check-in" className="panel flex flex-col gap-4 p-edge">
              <div><h2>Check-in, {show(latest.day)}</h2>{!latest.answeredAt && <p className="text-sm text-muted">Waiting for your answer</p>}</div>
              <CheckInView item={latest} before={earlier[0]} unit={user.unit} who={client.name} />
              {client.shareFood ? <p className="border-t border-line pt-4">{adviceText(latest.advice, user.unit, client.name)}{latest.advice.kind === "change" && !change && (latest.decision ? latest.decision === "took" ? " Changed." : " You kept the targets." : " The targets have changed since.")}</p>
                : <p className="border-t border-line pt-4 text-muted">Calorie suggestions show up here once {client.name} shares their food.</p>}
              <CheckInAnswer key={latest.id} id={latest.id} name={client.name} change={change} reply={latest.reply} />
              {earlier.length > 0 && (
                <ul className="-mb-2 divide-y divide-line border-t border-line">{earlier.map((c, i) => (
                  <li key={c.id}><details><summary className="flex min-h-12 items-center justify-between gap-3"><span className="font-medium">{show(c.day)}</span><span className="tabular-nums text-muted">{fromKg(c.kg, user.unit)} {user.unit}</span></summary>
                    <div className="flex flex-col gap-3 pb-4"><CheckInView item={c} before={earlier[i + 1]} unit={user.unit} who={client.name} />{c.reply && <p className="whitespace-pre-line break-words rounded-xl bg-raised px-4 py-3"><span className="block text-sm text-muted">You answered</span>{c.reply}</p>}</div></details></li>
                ))}</ul>
              )}
            </section>
          )}
          {about.details && (
            <section aria-label="About" className="panel flex flex-col gap-4 p-edge">
              <div><h2>About {client.name}</h2><p className="text-sm text-muted">Answered {timeAgo(about.details.updatedAt, tz, true)}</p></div>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-4">
                {([["Goal", goals.find((g) => g.id === about.details!.goal)!.name], ["Activity", activities.find((a) => a.id === about.details!.activity)!.name], ["Age", `${about.details.age}`], ["Sex", about.details.sex === "male" ? "Male" : "Female"],
                  ["Height", heightText(about.details.cm, user.unit)], ["Weight then", `${fromKg(about.details.kg, user.unit)} ${user.unit}`],
                  ...(about.details.eating ? [["Eats", dietName(about.details.eating.diet)], ["Leaves out", avoidText(about.details.eating.avoid) || "Nothing"]] : [])] as [string, string][]).map(([k, v]) => <div key={k}><dt className="text-sm text-muted">{k}</dt><dd className="font-semibold">{v}</dd></div>)}
              </dl>
              {plan && <p className="text-muted">Suggested for this: {whole(plan.kcal)} kcal, {whole(plan.protein)} g protein, {whole(plan.carbs)} g carbs, {whole(plan.fat)} g fat.</p>}
            </section>
          )}
          <section aria-label="Routines" className="panel flex flex-col gap-4 p-edge">
            <h2>Routines you sent</h2>
            {sent.length ? (
              <ul className="-my-1 divide-y divide-line">{sent.map((s) => {
                const schedule = scheduleOf(s), last = s.times[0];
                return (
                  <li key={s.id} className="py-4 first:pt-0">
                    <div className="flex items-center gap-1"><p className="min-w-0 flex-1 break-words font-semibold">{s.name}</p>
                      {s.sourceId && <Link href={`/assign?client=${client.id}&routine=${s.sourceId}`} aria-label={`Change ${s.name}`} className="grid size-11 shrink-0 place-items-center rounded-full text-muted hover:text-ink"><Icon name="edit" className="size-5" /></Link>}
                      <TakeBack id={s.id} name={s.name} client={client.name} /></div>
                    {schedule && <div className="mb-2"><ScheduleLine schedule={schedule} today={today} trained={s.times.map((t) => dayKey(t, tz))} /></div>}
                    <p className="text-sm text-muted">{last ? `Done ${plural(s.times.length, "time")}, last ${timeAgo(last, tz, true)}` : `Sent ${s.sentAt ? timeAgo(s.sentAt, tz, true) : ""}, not done yet`}</p>
                  </li>
                );
              })}</ul>
            ) : <p className="text-muted">Nothing yet. Send one of your routines, for certain days and weeks if you like.</p>}
            <Link href={`/assign?client=${client.id}`} className="btn-primary">Assign a routine</Link>
          </section>
          {weights && (
            <section aria-label="Body weight" className="panel p-edge">
              <h2>Body weight</h2>
              {weights.length ? <p className="mt-2"><Stat>{`${fromKg(weights.at(-1)!.weight, user.unit)} ${user.unit}`}</Stat> <span className="text-muted">{show(weights.at(-1)!.day)}</span></p> : <p className="mt-1 text-muted">Nothing logged yet.</p>}
              {weights.length > 1 && <div className="mt-5"><ProgressChart unit={user.unit} title="Body weight" points={weights.map((e) => ({ t: Date.parse(e.day), label: show(e.day), value: fromKg(e.weight, user.unit) }))} /></div>}
            </section>
          )}
          {food && (
            <section aria-label="Daily targets" className="panel p-edge">
              <h2>Daily targets</h2>
              <p className="mt-1 text-muted">{!target ? `${client.name} has no targets yet.` : target.coachId === user.id ? `Set by you${target.setAt ? ` ${timeAgo(target.setAt, tz, true)}` : ""}.` : `Set by ${client.name}${target.setAt ? ` ${timeAgo(target.setAt, tz, true)}` : ""}. Saving replaces them.`}</p>
              <ClientTargets key={latest?.decision} client={{ id: client.id, name: client.name }} current={target} />
            </section>
          )}
          {food && (
            <section aria-label="Food" className="panel p-edge">
              <h2>Food, last 7 days</h2>
              {days.length ? (
                <>
                  <p className="mt-1 text-muted">On {days.length} logged {days.length === 1 ? "day" : "days"}: {whole(mean("kcal"))} kcal and {whole(mean("protein"))} g protein on average.</p>
                  <table className="mt-4 w-full text-left tabular-nums"><thead className="text-sm text-muted"><tr><th className="pb-2 font-medium">Day</th><th className="pb-2 text-right font-medium">Calories</th><th className="pb-2 text-right font-medium">Protein</th></tr></thead>
                    <tbody className="divide-y divide-line">{days.map((d) => <tr key={d.day}><td className="py-2.5">{show(d.day, { weekday: "short", day: "numeric", month: "short" })}</td><td className="py-2.5 text-right">{whole(d.kcal)}</td><td className="py-2.5 text-right">{whole(d.protein)} g</td></tr>)}</tbody></table>
                </>
              ) : <p className="mt-1 text-muted">Nothing logged in these days.</p>}
            </section>
          )}
          {off && <p className="text-sm text-muted">{client.name} doesn&apos;t share {off} with you. They can turn that on in Flames Coaching, under Coach.</p>}
        </>
      )}
      <section aria-label="Workouts" className="flex flex-col gap-3">
        <h2>Workouts</h2>
        {feed.items.length ? <div className="grid items-start gap-3 md:grid-cols-2">{feed.items.map((i) => <FeedCard key={i.id} item={i} lines={lines[i.id] ?? []} unit={user.unit} timeZone={tz} />)}</div>
          : <p className="panel p-edge text-muted">{before ? "Nothing older than this." : `${client.name} has no finished workouts yet.`}</p>}
        <div className="flex gap-2">
          {before && <Link className="btn-quiet" href={`/clients/${client.id}`}>Newest</Link>}
          {feed.more && <Link className="btn-quiet" href={`/clients/${client.id}?before=${feed.more.getTime()}`}>Older</Link>}
        </div>
      </section>
      <div className="flex flex-col items-center"><p className="text-sm text-muted">Client since {formatDate(client.since, tz, true)}</p><RemoveClient id={client.id} name={client.name} /></div>
    </>
  );
}
