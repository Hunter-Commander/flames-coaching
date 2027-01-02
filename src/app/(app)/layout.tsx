import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { CoachLink } from "@/components/coach-link";
import { TapFeedback } from "@/components/feedback";
import { IconMotion } from "@/components/icon-motion";
import { Logo } from "@/components/logo";
import { Nav } from "@/components/nav";
import { OnTheWay } from "@/components/on-the-way";
import { TimeZone } from "@/components/time-zone";
import { requireUser } from "@/lib/auth";
import { getNews } from "@/lib/coach-queries";
import { getActiveWorkout, getTimeZone } from "@/lib/queries";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const [active, tz, news] = await Promise.all([getActiveWorkout(user.id), getTimeZone(), getNews(user.id)]);
  return (
    <div className="mx-auto max-w-5xl px-4 pb-[calc(9rem+env(safe-area-inset-bottom))] pt-[env(safe-area-inset-top)] sm:px-8 sm:pb-16">
      <header className="flex items-center justify-between gap-4 py-3 sm:py-5">
        <Link href="/today" className="flex min-h-11 items-center"><Logo /></Link>
        <div className="flex items-center gap-3">
          <Nav active={active ? { id: active.id, name: active.name, startedAt: active.startedAt.getTime() } : null} />
          <CoachLink news={news} />
          <Link href="/settings" aria-label="Settings" className="grid size-11 place-items-center glass rounded-full transition hover:brightness-125">
            <Avatar name={user.name} image={user.image} className="size-10" />
          </Link>
        </div>
      </header>
      <main className="flex flex-col gap-6 pt-2 sm:gap-8 sm:pt-6">{children}</main>
      <OnTheWay />
      <IconMotion />
      <TapFeedback />
      <TimeZone current={tz} />
    </div>
  );
}
