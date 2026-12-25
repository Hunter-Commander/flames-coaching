import Link from "next/link";
import { AccountForms, SignOut } from "@/components/account";
import { Credit } from "@/components/credit";
import { Icon, type IconName } from "@/components/icon";
import { Submit } from "@/components/submit";
import { setUnit } from "@/lib/actions";
import { requireUser } from "@/lib/auth";
import { exercises } from "@/lib/exercises";
import { getProgram, progressOf } from "@/lib/programs";
import { getActiveRun, getLogTotals, getPlans } from "@/lib/queries";
import { plural } from "@/lib/schedule";

export const metadata = { title: "You" };

export default async function Settings() {
  const user = await requireUser();
  const [plans, run, totals] = await Promise.all([getPlans(user.id), getActiveRun(user.id), getLogTotals(user.id)]);
  const program = run && getProgram(run.programId), at = program && progressOf(program, run.trained);
  const rows: [string, IconName, string, string][] = [
    ...(program && at ? [["/today?split=program", "play", program.name, at.finished ? "Complete" : `Week ${at.week} of ${program.weeks}`] as [string, IconName, string, string]] : []),
    ["/plans", "edit", "Workout builder", plural(plans.length, "routine")],
    ["/exercises", "exercises", "Exercise library", `${exercises.length} moves`],
    ["/history", "history", "Workout logs", `${totals.n} logged`],
  ];
  return (
    <>
      <h1>You</h1>
      <nav aria-label="Your training" className="panel overflow-hidden">
        <ul className="divide-y divide-line">
          {rows.map(([href, icon, title, note]) => (
            <li key={href}><Link href={href} className="flex min-h-13 items-center gap-3 px-4 transition hover:bg-raised">
              <Icon name={icon} className="size-5 shrink-0 text-link" /><span className="min-w-0 flex-1 truncate font-semibold">{title}</span>
              <span className="shrink-0 text-sm text-muted">{note}</span><Icon name="next" className="size-4 shrink-0 text-muted" /></Link></li>
          ))}
        </ul>
      </nav>
      <section className="flex flex-col gap-3">
        <h2>Weights</h2>
        <div className="flex max-w-sm rounded-2xl bg-surface p-1">
          {(["kg", "lb"] as const).map((u) => (
            <form key={u} className="flex-1" action={setUnit.bind(null, u)}>
              <Submit className={`w-full ${user.unit === u ? "btn-light" : "btn-text"}`}>
                {u === "kg" ? "Kilograms" : "Pounds"}{user.unit === u && <span className="sr-only"> (selected)</span>}
              </Submit>
            </form>
          ))}
        </div>
        <p className="text-muted">Past workouts are converted too.</p>
      </section>
      <section className="flex flex-col items-start gap-3">
        <h2>Account</h2>
        <p>{user.name}, <span className="text-muted">{user.email}</span></p>
        <SignOut />
      </section>
      <AccountForms />
      <Credit />
    </>
  );
}
