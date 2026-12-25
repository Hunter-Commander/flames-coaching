import Link from "next/link";
import { Icon } from "@/components/icon";
import { requireUser } from "@/lib/auth";
import { dayKey, formatDate, getHistory, getTimeZone } from "@/lib/queries";
import { addDays, weekStart, weekStreak } from "@/lib/stats";
import { formatDuration, formatVolume } from "@/lib/units";

export const metadata = { title: "History" };
const PAGE = 50, WEEKS = 16;

export default async function History({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const user = await requireUser();
  const page = Math.max(1, Number.parseInt((await searchParams).page ?? "") || 1);
  const [rows, recent, tz] = await Promise.all([
    getHistory(user.id, { limit: PAGE + 1, offset: (page - 1) * PAGE }),
    getHistory(user.id, { limit: 400, since: new Date(Date.now() - 366 * 864e5) }), getTimeZone(),
  ]);
  const today = dayKey(new Date(), tz), first = addDays(weekStart(today), -7 * (WEEKS - 1));
  const byDay = new Map(recent.map((w) => [dayKey(w.startedAt, tz), w]));
  const streak = weekStreak([...byDay.keys()], today);
  const inView = [...byDay].filter(([d]) => d >= first);
  const most = Math.max(1, ...inView.map(([, w]) => w.sets));
  const months: { label: string; rows: typeof rows }[] = [];
  for (const w of rows.slice(0, PAGE)) {
    const label = w.startedAt.toLocaleDateString("en", { timeZone: tz, month: "long", year: "numeric" });
    if (months.at(-1)?.label !== label) months.push({ label, rows: [] });
    months.at(-1)!.rows.push(w);
  }
  return (
    <>
      <h1>History</h1>
      {!rows.length && <p className="panel p-6 text-muted">{page > 1 ? "Nothing older than this." : <>No finished workouts yet. <Link className="link" href="/today">Start one</Link>.</>}</p>}
      {page === 1 && rows.length > 0 && (
        <section className="panel p-5 sm:p-6">
          <div className="flex items-baseline justify-between gap-4">
            <h2>Last {WEEKS} weeks</h2>
            <p className="text-muted"><strong className="font-semibold text-ink">{streak} {streak === 1 ? "week" : "weeks"}</strong> in a row</p>
          </div>
          <div className="mt-4 grid grid-flow-col grid-rows-7 gap-1 sm:gap-1.5" style={{ gridTemplateColumns: `repeat(${WEEKS}, minmax(0, 1fr))` }}>
            {Array.from({ length: WEEKS * 7 }, (_, i) => addDays(first, i)).map((day) => {
              const w = byDay.get(day);
              if (day > today) return <span key={day} />;
              const box = "aspect-square rounded-[4px] sm:rounded-md";
              return w
                ? <Link key={day} href={`/workout/${w.id}`} title={`${formatDate(w.startedAt, tz)}: ${w.name}, ${w.sets} sets`} aria-label={`${formatDate(w.startedAt, tz)}: ${w.name}, ${w.sets} sets`}
                    className={`${box} transition hover:brightness-125`} style={{ background: `color-mix(in oklab, var(--mark) ${Math.round(45 + (w.sets / most) * 55)}%, var(--sunken))` }} />
                : <span key={day} className={`${box} bg-sunken ${day === today ? "outline outline-ink" : ""}`} />;
            })}
          </div>
          <p className="mt-3 text-sm text-muted">Each column is a week, Monday at the top. Brighter means more sets. Tap a day to open it.</p>
        </section>
      )}
      {months.map((m) => (
        <section key={m.label} className="flex flex-col gap-3">
          <h2>{m.label}</h2>
          <ul className="panel divide-y divide-line overflow-hidden">
            {m.rows.map((w) => (
              <li key={w.id}>
                <Link href={`/workout/${w.id}`} className="flex items-center gap-4 p-4 transition hover:bg-raised">
                  <span className="figure w-10 text-center text-3xl">{Number(dayKey(w.startedAt, tz).slice(8))}</span>
                  <span className="flex-1"><span className="block font-semibold">{w.name}</span>
                    <span className="text-sm text-muted">{w.sets} {w.sets === 1 ? "set" : "sets"}, {formatDuration(w.startedAt, w.finishedAt)}{w.volume > 0 && `, ${formatVolume(w.volume, user.unit)}`}</span></span>
                  <Icon name="next" className="size-5 text-muted" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <div className="flex gap-2">
        {page > 1 && <Link className="btn-quiet" href={`?page=${page - 1}`}>Newer</Link>}
        {rows.length > PAGE && <Link className="btn-quiet" href={`?page=${page + 1}`}>Older</Link>}
      </div>
    </>
  );
}
