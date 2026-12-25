import Link from "next/link";
import { initialOf } from "@/components/avatar";
import { CoachNav } from "~/components/coach-nav";
import { IconMotion } from "@/components/icon-motion";
import { TimeZone } from "@/components/time-zone";
import { APP_NAME } from "@/lib/brand";
import { requireCoach } from "~/lib/queries";
import { getTimeZone } from "@/lib/queries";

export default async function CoachLayout({ children }: { children: React.ReactNode }) {
  const { user } = await requireCoach(), tz = await getTimeZone();
  return (
    <div className="mx-auto max-w-5xl px-4 pb-[calc(9rem+env(safe-area-inset-bottom))] pt-[env(safe-area-inset-top)] sm:px-8 sm:pb-16">
      <header className="flex items-center justify-between gap-4 py-3 sm:py-5">
        <Link href="/clients" className="flex min-h-11 items-center gap-2.5"><span className="poster text-2xl">{APP_NAME}</span><span className="text-lg font-semibold text-muted">Coach</span></Link>
        <div className="flex items-center gap-2 sm:gap-3">
          <CoachNav />
          <Link href="/settings" aria-label="Settings" className="grid size-11 place-items-center glass rounded-full font-semibold uppercase transition hover:brightness-125">{initialOf(user.name)}</Link>
        </div>
      </header>
      <main className="flex flex-col gap-6 pt-2 sm:gap-8 sm:pt-6">{children}</main>
      <IconMotion />
      <TimeZone current={tz} />
    </div>
  );
}
