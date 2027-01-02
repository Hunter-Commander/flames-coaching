"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import type { Person } from "@/lib/coaching";
import { scheduleOf } from "@/lib/schedule";
import { Avatar } from "@/components/avatar";
import { readSchedule, ScheduleFields, scheduleText, WEEKS_ERROR } from "@/components/schedule-fields";
import { assignRoutine } from "~/lib/actions";
import { MailCheck } from "./mail-check";

type Copy = { clientId: string; sourceId: string; note: string | null; days: number[] | null; weeks: number | null; startsOn: string | null };
type Props = { clients: Person[]; routines: { id: string; name: string; detail: string }[]; copies: Copy[]; today: string; client?: string; routine?: string; /** Made for this client only, so there's nothing to choose. */ own?: boolean };
const names = (list: string[]) => (list.length > 1 ? `${list.slice(0, -1).join(", ")} and ${list.at(-1)}` : list[0]);

export function AssignForm({ clients, routines, copies, today, client, routine, own }: Props) {
  // Opened from a routine that was already sent: start from what that client has.
  const old = copies.find((c) => c.clientId === client && c.sourceId === routine);
  const [pick, setPick] = useState(routine ?? "");
  const [who, setWho] = useState<string[]>(client ? [client] : []);
  const [when, setWhen] = useState(() => scheduleText(old ? scheduleOf(old) : null, today));
  const [note, setNote] = useState(old?.note ?? "");
  const [error, setError] = useState("");
  const [sent, setSent] = useState("");
  const [busy, begin] = useTransition();
  const toggle = <T,>(list: T[], x: T) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x]);
  const schedule = readSchedule(when);
  const have = clients.filter((c) => who.includes(c.id) && copies.some((x) => x.clientId === c.id && x.sourceId === pick));

  if (sent) return (
    <section className="panel flex flex-col gap-4 p-edge">
      <p role="status" className="flex items-center gap-4 text-lg font-semibold leading-snug"><span className="grid size-14 shrink-0 place-items-center rounded-full bg-done text-on-done"><MailCheck /></span>{sent}</p>
      <Link href={client ? `/clients/${client}` : "/clients"} className="btn-primary">{client ? `Back to ${clients.find((c) => c.id === client)?.name}` : "Back to clients"}</Link>
      {!own && <button className="btn-quiet" onClick={() => { setSent(""); setPick(""); setWhen(scheduleText(null, today)); setNote(""); }}>Assign another routine</button>}
    </section>
  );
  return (
    <form noValidate className="flex flex-col gap-4" onSubmit={(e) => {
      e.preventDefault();
      if (!pick) return setError("Pick a routine to send.");
      if (!who.length) return setError("Pick at least one client.");
      if (when.days.length && !schedule) return setError(WEEKS_ERROR);
      setError("");
      begin(async () => {
        const r = await assignRoutine({ planId: pick, clientIds: who, note, schedule }).catch(() => ({ ok: false as const, error: "Couldn't send. Check your connection and try again." }));
        if (!r.ok) return setError(r.error);
        setSent(`Sent ${routines.find((x) => x.id === pick)?.name} to ${names(clients.filter((c) => who.includes(c.id)).map((c) => c.name))}.`);
        scrollTo(0, 0);
      });
    }}>
      {!own && <><section className="panel p-edge">
        <label className="flex flex-col gap-2"><span className="text-lg font-semibold">Routine</span>
          <select className="field" required value={pick} onChange={(e) => { setPick(e.target.value); setError(""); }}>
            <option value="">Choose one of your routines</option>
            {routines.map((r) => <option key={r.id} value={r.id}>{r.name}, {r.detail}</option>)}
          </select>
        </label>
      </section>
      <fieldset className="panel p-edge">
        <legend className="contents"><span className="flex items-center justify-between gap-3"><span className="text-lg font-semibold">Clients</span></span></legend>
        {clients.length > 1 && <button type="button" className="btn-text -ml-2 !min-h-11 !px-2" onClick={() => setWho(who.length === clients.length ? [] : clients.map((c) => c.id))}>{who.length === clients.length ? "Clear all" : "Select all"}</button>}
        <ul className="divide-y divide-line">
          {clients.map((c) => (
            <li key={c.id}>
              <label className="flex min-h-14 cursor-pointer items-center gap-3 py-2">
                <Avatar name={c.name} image={c.image} className="size-9 bg-raised text-sm" /><span className="min-w-0 flex-1 break-words font-medium">{c.name}</span>
                <input type="checkbox" className="size-6 accent-(--accent)" checked={who.includes(c.id)} onChange={() => setWho(toggle(who, c.id))} />
              </label>
            </li>
          ))}
        </ul>
        {have.length > 0 && <p className="mt-3 text-sm text-muted">{names(have.map((c) => c.name))} already {have.length === 1 ? "has" : "have"} this routine. Sending it replaces their copy, note and planned days.</p>}
      </fieldset></>}
      <ScheduleFields value={when} onChange={setWhen} hint="Leave the days empty to let them do it whenever they like." />
      <section className="panel p-edge">
        <label className="flex flex-col gap-2"><span className="text-lg font-semibold">Note</span>
          <textarea className="field min-h-24 py-3" maxLength={500} placeholder="Optional. Leave two reps in the tank on every set" value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
      </section>
      {error && <p role="alert" className="text-danger">{error}</p>}
      <button className="btn-primary !min-h-14 text-lg" disabled={busy}>{who.length > 1 ? `Send to ${who.length} clients` : own ? `Send to ${clients.find((c) => c.id === client)?.name}` : "Send routine"}</button>
    </form>
  );
}
