"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import { assignRoutine } from "@/lib/coach-actions";
import type { Person } from "@/lib/coaching";
import { parseNumber } from "@/lib/food";
import { dayNames, lastDay, MAX_WEEKS, plural, scheduleOf, shortDay, WEEKDAYS } from "@/lib/schedule";
import { Avatar } from "./avatar";
import { Icon } from "./icon";

type Copy = { clientId: string; sourceId: string; note: string | null; days: number[] | null; weeks: number | null; startsOn: string | null };
type Props = { clients: Person[]; routines: { id: string; name: string; detail: string }[]; copies: Copy[]; today: string; client?: string; routine?: string };
const names = (list: string[]) => (list.length > 1 ? `${list.slice(0, -1).join(", ")} and ${list.at(-1)}` : list[0]);

export function AssignForm({ clients, routines, copies, today, client, routine }: Props) {
  // Opened from a routine that was already sent: start from what that client has.
  const old = copies.find((c) => c.clientId === client && c.sourceId === routine), plan = old && scheduleOf(old);
  const [pick, setPick] = useState(routine ?? "");
  const [who, setWho] = useState<string[]>(client ? [client] : []);
  const [days, setDays] = useState<number[]>(plan?.days ?? []);
  const [weeks, setWeeks] = useState(String(plan?.weeks ?? 4));
  const [start, setStart] = useState(plan?.startsOn ?? today);
  const [note, setNote] = useState(old?.note ?? "");
  const [error, setError] = useState("");
  const [sent, setSent] = useState("");
  const [busy, begin] = useTransition();
  const toggle = <T,>(list: T[], x: T) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x]);
  const n = parseNumber(weeks) ?? 0, okWeeks = Number.isInteger(n) && n >= 1 && n <= MAX_WEEKS;
  const schedule = days.length && okWeeks && start ? { days: [...days].sort(), weeks: n, startsOn: start } : null;
  const have = clients.filter((c) => who.includes(c.id) && copies.some((x) => x.clientId === c.id && x.sourceId === pick));

  if (sent) return (
    <section className="panel flex flex-col gap-4 p-5 sm:p-6">
      <p role="status" className="flex items-start gap-3 text-lg font-semibold"><span className="grid size-8 shrink-0 place-items-center rounded-full bg-done text-on-done"><Icon name="check" className="size-5" weight={3} /></span>{sent}</p>
      <Link href={client ? `/coach/clients/${client}` : "/coach/clients"} className="btn-light">{client ? `Back to ${clients.find((c) => c.id === client)?.name}` : "Back to clients"}</Link>
      <button className="btn-quiet" onClick={() => { setSent(""); setPick(""); setDays([]); setNote(""); setStart(today); }}>Assign another routine</button>
    </section>
  );
  return (
    <form className="flex flex-col gap-4" onSubmit={(e) => {
      e.preventDefault();
      if (!who.length) return setError("Pick at least one client.");
      if (days.length && !schedule) return setError(`Enter a start day and a number of weeks from 1 to ${MAX_WEEKS}.`);
      setError("");
      begin(async () => {
        const r = await assignRoutine({ planId: pick, clientIds: who, note, schedule }).catch(() => ({ ok: false as const, error: "Couldn't send. Check your connection and try again." }));
        if (!r.ok) return setError(r.error);
        setSent(`Sent ${routines.find((x) => x.id === pick)?.name} to ${names(clients.filter((c) => who.includes(c.id)).map((c) => c.name))}.`);
        scrollTo(0, 0);
      });
    }}>
      <section className="panel p-5 sm:p-6">
        <label className="flex flex-col gap-2"><span className="text-xl font-semibold">Routine</span>
          <select className="field" required value={pick} onChange={(e) => setPick(e.target.value)}>
            <option value="">Choose one of your routines</option>
            {routines.map((r) => <option key={r.id} value={r.id}>{r.name}, {r.detail}</option>)}
          </select>
        </label>
      </section>
      <fieldset className="panel p-5 sm:p-6">
        <legend className="contents"><span className="flex items-center justify-between gap-3"><span className="text-xl font-semibold">Clients</span></span></legend>
        {clients.length > 1 && <button type="button" className="btn-text -ml-2 !min-h-11 !px-2" onClick={() => setWho(who.length === clients.length ? [] : clients.map((c) => c.id))}>{who.length === clients.length ? "Clear all" : "Select all"}</button>}
        <ul className="divide-y divide-line">
          {clients.map((c) => (
            <li key={c.id}>
              <label className="flex min-h-14 cursor-pointer items-center gap-3 py-2">
                <Avatar name={c.name} className="size-9 text-sm" /><span className="min-w-0 flex-1 break-words font-medium">{c.name}</span>
                <input type="checkbox" className="size-6 accent-(--accent)" checked={who.includes(c.id)} onChange={() => setWho(toggle(who, c.id))} />
              </label>
            </li>
          ))}
        </ul>
        {have.length > 0 && <p className="mt-3 text-sm text-muted">{names(have.map((c) => c.name))} already {have.length === 1 ? "has" : "have"} this routine. Sending it replaces their copy, note and planned days.</p>}
      </fieldset>
      <section aria-label="Days and weeks" className="panel flex flex-col gap-4 p-5 sm:p-6">
        <div><h2>Days and weeks</h2><p className="mt-1 text-muted">Leave the days empty to let them do it whenever they like.</p></div>
        <div role="group" aria-label="Days" className="grid grid-cols-7 gap-1">
          {WEEKDAYS.map((d, i) => <button key={d} type="button" aria-pressed={days.includes(i + 1)} onClick={() => setDays(toggle(days, i + 1))} className="chip w-full justify-center !bg-raised !px-0 text-sm aria-pressed:!bg-ink">{d}</button>)}
        </div>
        {days.length > 0 && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <label className="flex min-w-0 flex-col gap-1.5">Number of weeks<input className="field" inputMode="numeric" maxLength={2} value={weeks} onChange={(e) => setWeeks(e.target.value.replace(/\D/g, ""))} /></label>
              <label className="flex min-w-0 flex-col gap-1.5">Starts<input className="field min-w-0 !px-3" type="date" value={start} onChange={(e) => setStart(e.target.value)} /></label>
            </div>
            <p aria-live="polite" className="rounded-xl bg-raised px-4 py-3">{schedule ? `${dayNames(days)} for ${plural(n, "week")}: ${plural(n * days.length, "session")}, ending ${shortDay(lastDay(schedule))}.` : `Enter a start day and 1 to ${MAX_WEEKS} weeks.`}</p>
          </>
        )}
      </section>
      <section className="panel p-5 sm:p-6">
        <label className="flex flex-col gap-2"><span className="text-xl font-semibold">Note</span>
          <textarea className="field min-h-24 py-3" maxLength={500} placeholder="Optional. Leave two reps in the tank on every set" value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
      </section>
      {error && <p role="alert" className="text-danger">{error}</p>}
      <button className="btn-light !min-h-14 text-lg" disabled={busy || !pick || !who.length}>{who.length > 1 ? `Send to ${who.length} clients` : "Send routine"}</button>
    </form>
  );
}
