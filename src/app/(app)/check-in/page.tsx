import Link from "next/link";
import { Back } from "@/components/back";
import { DecideAdvice, DeleteCheckIn } from "@/components/check-in-buttons";
import { CheckInForm } from "@/components/check-in-form";
import { CheckInView } from "@/components/check-in-view";
import { requireUser } from "@/lib/auth";
import { adviceText, stillFits } from "@/lib/check-in";
import { getCheckIns } from "@/lib/check-in-queries";
import { getMyCoach } from "@/lib/coach-queries";
import { whole } from "@/lib/food";
import { getTargets } from "@/lib/food-queries";
import { dayKey, getBodyWeights, getTimeZone } from "@/lib/queries";
import { POINTS } from "@/lib/rewards";
import { shortDay } from "@/lib/schedule";
import { addDays, weekStart } from "@/lib/stats";
import { fromKg } from "@/lib/units";

export const metadata = { title: "Weekly check-in" };

export default async function CheckInPage({ searchParams }: { searchParams: Promise<{ change?: string }> }) {
  const user = await requireUser(), { change } = await searchParams;
  const [list, coach, target, weights, tz] = await Promise.all([getCheckIns(user.id), getMyCoach(user.id), getTargets(user.id), getBodyWeights(user.id), getTimeZone()]);
  const week = weekStart(dayKey(new Date(), tz)), now = list.find((c) => c.week === week) ?? null, past = list.filter((c) => c !== now);
  const head = <div><Back href="/progress">Progress</Back><h1>Weekly check-in</h1></div>;
  if (!now || (change && !now.answeredAt)) return (
    <>
      {head}
      <p className="-mt-3 text-muted">{now ? "Changing this week's answers." : `About a minute, once a week. It earns ${POINTS.checkIn} points.`}</p>
      <CheckInForm unit={user.unit} coach={coach?.name ?? null} food={!!coach?.shareFood} last={weights.at(-1)?.weight ?? null} now={now} />
      {now && <Link href="/check-in" className="btn-text self-center">Cancel</Link>}
      {earlier()}
    </>
  );

  const { advice } = now, sent = !!coach && now.sentTo === coach.id, theirs = sent && coach.shareFood, open = !now.decision && stillFits(advice, target);
  return (
    <>
      {head}
      <section aria-label="This week" className="stage flex flex-col gap-4 p-edge">
        <div><h2>Done for this week</h2><p className="text-sm text-muted">{shortDay(now.day)}. {sent ? `Sent to ${coach.name}.` : "Only you can see it."} The next one opens {shortDay(addDays(week, 7))}.</p></div>
        <CheckInView item={now} before={past[0]} unit={user.unit} />
        {!now.answeredAt && <Link href="/check-in?change=1" className="btn-quiet">Change my answers</Link>}
      </section>
      {now.reply && coach && <section aria-label={`Answer from ${coach.name}`} className="panel flex flex-col gap-2 p-edge"><h2>{coach.name} answered</h2><p className="whitespace-pre-line break-words">{now.reply}</p></section>}
      <section aria-label="Your calories" className="panel flex flex-col gap-4 p-edge">
        <h2>Your calories</h2>
        <p>{adviceText(advice, user.unit)}</p>
        {advice.kind === "setup" && <Link href="/food/targets" className="btn-quiet">Set daily targets</Link>}
        {advice.kind === "change" && (now.decision ? <p className="rounded-xl bg-raised px-4 py-3">{theirs || now.answeredAt ? coach?.name ?? "Your coach" : "You"} {now.decision === "took" ? `changed it to ${whole(advice.to.kcal)} kcal.` : `kept ${whole(advice.at.kcal)} kcal.`}</p>
          : !open ? <p className="rounded-xl bg-raised px-4 py-3">Your targets have changed since, so this no longer applies.</p>
          : theirs ? <p className="rounded-xl bg-raised px-4 py-3">{coach.name} decides on this. Your targets stay the same until then.</p>
          : <DecideAdvice id={now.id} from={advice.at.kcal} to={advice.to.kcal} />)}
        <p className="text-sm text-muted">An estimate from your weight, not medical advice.</p>
      </section>
      {earlier()}
      <DeleteCheckIn id={now.id} day={shortDay(now.day)} />
    </>
  );

  function earlier() {
    return past.length > 0 && (
      <section aria-label="Earlier check-ins" className="flex flex-col gap-3">
        <h2>Earlier check-ins</h2>
        <ul className="panel divide-y divide-line">
          {past.map((c, i) => (
            <li key={c.id}><details><summary className="flex min-h-14 items-center justify-between gap-3 px-edge"><span className="font-medium">{shortDay(c.day)}</span><span className="tabular-nums text-muted">{fromKg(c.kg, user.unit)} {user.unit}</span></summary>
              <div className="flex flex-col gap-4 px-edge pb-4"><CheckInView item={c} before={past[i + 1]} unit={user.unit} />
                {c.reply && <p className="whitespace-pre-line break-words rounded-xl bg-raised px-4 py-3"><span className="block text-sm text-muted">Your coach answered</span>{c.reply}</p>}
                <DeleteCheckIn id={c.id} day={shortDay(c.day)} /></div></details></li>
          ))}
        </ul>
      </section>
    );
  }
}
