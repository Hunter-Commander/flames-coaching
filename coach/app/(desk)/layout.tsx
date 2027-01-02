import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { getAlerts } from "@/lib/alert-queries";
import { Bell } from "~/components/alerts";
import { CoachNav } from "~/components/coach-nav";
import { IconMotion } from "@/components/icon-motion";
import { Logo } from "@/components/logo";
import { OnTheWay } from "@/components/on-the-way";
import { TimeZone } from "@/components/time-zone";
import { requireCoach } from "~/lib/queries";
import { getTimeZone } from "@/lib/queries";

export default async function CoachLayout({ children }: { children: React.ReactNode }) {
  const { user } = await requireCoach(), tz = await getTimeZone(), stamp = Date.now(), alerts = await getAlerts(user.id, tz);
  return (
    <div className="mx-auto max-w-5xl px-4 pb-[calc(9rem+env(safe-area-inset-bottom))] pt-[env(safe-area-inset-top)] sm:px-8 sm:pb-16">
      <header className="flex items-center justify-between gap-4 py-3 sm:py-5">
        <Link href="/clients" className="flex min-h-11 items-center"><Logo coach /></Link>
        <div className="flex items-center gap-3">
          <CoachNav />
          <Bell count={alerts.filter((a) => a.unread).length} stamp={stamp} userId={user.id} />
          <Link href="/settings" aria-label="Settings" className="grid size-11 place-items-center glass rounded-full transition hover:brightness-125"><Avatar name={user.name} image={user.image} className="size-10" /></Link>
        </div>
      </header>
      <main className="flex flex-col gap-6 pt-2 sm:gap-8 sm:pt-6">{children}</main>
      <OnTheWay />
      <IconMotion />
      <TimeZone current={tz} />
    </div>
  );
}
