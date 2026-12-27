"use client";
import { parseNumber } from "@/lib/food";
import { dayNames, lastDay, MAX_WEEKS, plural, shortDay, WEEKDAYS, type Schedule } from "@/lib/schedule";

export type ScheduleText = { days: number[]; weeks: string; start: string };
export const scheduleText = (s: Schedule | null, today: string): ScheduleText => ({ days: s?.days ?? [], weeks: String(s?.weeks ?? 4), start: s?.startsOn ?? today });
export const WEEKS_ERROR = `Enter a start day and a number of weeks from 1 to ${MAX_WEEKS}.`;
/** Null when no days are picked, or when the rest isn't filled in properly. */
export function readSchedule({ days, weeks, start }: ScheduleText): Schedule | null {
  const n = parseNumber(weeks) ?? 0;
  return days.length && start && Number.isInteger(n) && n >= 1 && n <= MAX_WEEKS ? { days: [...days].sort(), weeks: n, startsOn: start } : null;
}

export function ScheduleFields({ value, onChange, hint }: { value: ScheduleText; onChange: (v: ScheduleText) => void; hint: string }) {
  const { days, weeks, start } = value, s = readSchedule(value);
  const toggle = (d: number) => onChange({ ...value, days: days.includes(d) ? days.filter((x) => x !== d) : [...days, d] });
  return (
    <section aria-label="Days and weeks" className="panel flex flex-col gap-4 p-edge">
      <div><h2>Days and weeks</h2><p className="mt-1 text-muted">{hint}</p></div>
      <div role="group" aria-label="Days" className="-mx-2 grid grid-cols-4 gap-0.5 min-[375px]:grid-cols-7">
        {WEEKDAYS.map((d, i) => <button key={d} type="button" aria-pressed={days.includes(i + 1)} onClick={() => toggle(i + 1)} className="chip w-full justify-center !bg-raised !px-0 text-sm aria-pressed:!bg-ink">{d}</button>)}
      </div>
      {days.length > 0 && (
        <>
          <div className="grid grid-cols-2 gap-3">
            <label className="flex min-w-0 flex-col gap-1.5">Number of weeks<input className="field" inputMode="numeric" maxLength={2} value={weeks} onChange={(e) => onChange({ ...value, weeks: e.target.value.replace(/\D/g, "") })} /></label>
            <label className="flex min-w-0 flex-col gap-1.5">Starts<input className="field min-w-0 !px-3" type="date" value={start} onChange={(e) => onChange({ ...value, start: e.target.value })} /></label>
          </div>
          <p aria-live="polite" className="rounded-xl bg-raised px-4 py-3">{s ? `${dayNames(s.days)} for ${plural(s.weeks, "week")}: ${plural(s.weeks * s.days.length, "session")}, ending ${shortDay(lastDay(s))}.` : `Enter a start day and 1 to ${MAX_WEEKS} weeks.`}</p>
        </>
      )}
    </section>
  );
}
