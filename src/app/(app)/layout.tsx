import Link from "next/link";
import { Nav } from "@/components/nav";
import { TimeZone } from "@/components/time-zone";
import { requireUser } from "@/lib/auth";
import { APP_NAME } from "@/lib/brand";
import { getTimeZone } from "@/lib/queries";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  await requireUser();
  return (
    <div className="mx-auto max-w-4xl px-4 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-[env(safe-area-inset-top)] sm:px-8 sm:pb-16">
      <header className="flex items-center justify-between py-3 sm:py-4">
        <Link href="/today" className="font-display text-xl font-semibold sm:text-2xl">{APP_NAME}</Link>
        <Nav />
      </header>
      <main className="flex flex-col gap-6 pt-2 sm:gap-8 sm:pt-8">{children}</main>
      <TimeZone current={await getTimeZone()} />
    </div>
  );
}
