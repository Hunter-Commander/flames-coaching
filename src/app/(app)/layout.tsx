import Link from "next/link";
import { initialOf } from "@/components/avatar";
import { CoachLink } from "@/components/coach-link";
import { Nav } from "@/components/nav";
import { TimeZone } from "@/components/time-zone";
import { requireUser } from "@/lib/auth";
import { APP_NAME } from "@/lib/brand";
import { getMyCoach, getNews, getProfile } from "@/lib/coach-queries";
import { getProgram, progressOf } from "@/lib/programs";
import { getActiveRun, getActiveWorkout, getPlans, getTimeZone } from "@/lib/queries";
import { planMinutes } from "@/lib/stats";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const [active, plans, run, tz, news, coach, profile] = await Promise.all([getActiveWorkout(user.id), getPlans(user.id), getActiveRun(user.id), getTimeZone(), getNews(user.id), getMyCoach(user.id), getProfile(user.id)]);
  const program = run && getProgram(run.programId);
  const at = program && progressOf(program, run.trained);
  return (
    <div className="mx-auto max-w-5xl px-4 pb-[calc(9rem+env(safe-area-inset-bottom))] pt-[env(safe-area-inset-top)] sm:px-8 sm:pb-16">
      <header className="flex items-center justify-between gap-4 py-3 sm:py-5">
        <Link href="/today" className="poster text-2xl">{APP_NAME}</Link>
        <div className="flex items-center gap-2 sm:gap-3">
          <Nav next={program && at && !at.finished ? { name: program.days[at.day - 1].name, detail: `${program.name}, week ${at.week}` } : null}
            active={active ? { id: active.id, name: active.name, startedAt: active.startedAt.getTime() } : null}
            plans={plans.map((p) => ({ id: p.id, name: p.name, detail: `${p.exercises.length} exercises, about ${planMinutes(p.exercises)} min` }))} />
          <CoachLink {...news} clientsOnly={!coach && profile.coaching} />
          <Link href="/settings" aria-label="Settings" className="grid size-11 place-items-center rounded-full bg-raised font-semibold uppercase transition hover:brightness-125">
            {initialOf(user.name)}
          </Link>
        </div>
      </header>
      <main className="flex flex-col gap-6 pt-2 sm:gap-8 sm:pt-6">{children}</main>
      <TimeZone current={tz} />
    </div>
  );
}
