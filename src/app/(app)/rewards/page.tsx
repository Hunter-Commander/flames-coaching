import { Back } from "@/components/back";
import { Icon } from "@/components/icon";
import { LevelRing } from "@/components/reward-parts";
import { requireUser } from "@/lib/auth";
import { countCheckIns, getTrained } from "@/lib/check-in-queries";
import { dayKey, getTimeZone } from "@/lib/queries";
import { badgeText, POINTS, RECORDS, rewardsOf } from "@/lib/rewards";
import { plural } from "@/lib/schedule";

export const metadata = { title: "Rewards" };

export default async function RewardsPage() {
  const user = await requireUser(), tz = await getTimeZone();
  const [trained, checkIns] = await Promise.all([getTrained(user.id, tz), countCheckIns(user.id)]);
  const r = rewardsOf(trained, checkIns, dayKey(new Date(), tz));
  return (
    <>
      <div><Back href="/progress">Progress</Back><h1>Rewards</h1></div>
      <section aria-label="Your level" className="stage flex flex-col items-center gap-4 p-edge text-center">
        <LevelRing rewards={r} size="large" />
        <div><p className="text-lg font-semibold">{r.points.toLocaleString("en")} points</p><p className="text-muted">{r.left.toLocaleString("en")} more for level {r.level + 1}</p></div>
        <p className="w-full border-t border-line pt-4">{r.streak ? <><strong className="font-semibold">{plural(r.streak, "week")} in a row</strong><span className="block text-sm text-muted">{r.thisWeek ? "You've trained this week, so it's safe until Sunday night." : "Train once before Monday to keep it going."}</span></>
          : <><strong className="font-semibold">No streak yet</strong><span className="block text-sm text-muted">Finish a workout this week to start one.</span></>}</p>
      </section>
      <section aria-label="Badges" className="flex flex-col gap-3">
        <h2>Badges</h2>
        <ul className="grid gap-3 md:grid-cols-2">
          {r.badges.map((b) => (
            <li key={b.id} className="panel flex items-center gap-4 p-edge">
              <span className={`grid size-12 shrink-0 place-items-center rounded-full ${b.reached ? "bg-gold text-bg" : "bg-raised text-muted"}`}><Icon name={b.icon} className="size-6" /></span>
              <div className="min-w-0 flex-1"><h3>{b.name}</h3><p className="text-sm text-muted">{b.reached ? `Earned: ${badgeText(b, b.reached)}` : "Not earned yet"}</p>
                {b.next && <><span className="mt-2 block h-1.5 rounded-full bg-raised"><span className="block h-full rounded-full bg-ink" style={{ width: `${(b.count / b.next) * 100}%` }} /></span><p className="mt-1 text-sm text-muted tabular-nums">{b.count.toLocaleString("en")} of {badgeText(b, b.next)}</p></>}</div>
            </li>
          ))}
        </ul>
      </section>
      <section aria-label="How points work" className="panel p-edge">
        <h2>How points work</h2>
        <dl className="mt-3 divide-y divide-line">
          {[["A day you train", `${POINTS.day}`], [`Each personal best, up to ${RECORDS} a workout`, `${POINTS.record}`], ["Your weekly check-in", `${POINTS.checkIn}`]].map(([k, v]) => <div key={k} className="flex items-baseline justify-between gap-4 py-2.5"><dt>{k}</dt><dd className="figure text-2xl">{v}</dd></div>)}
        </dl>
        <p className="mt-2 text-sm text-muted">Past workouts count too. You never earn points for losing weight or eating less. Resting is part of training, so one workout a week keeps a streak.</p>
      </section>
    </>
  );
}
