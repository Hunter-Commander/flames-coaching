import Link from "next/link";
import { Barbell } from "./barbell";
import { Logo } from "./logo";

export function AuthFrame({ coach, children }: { coach?: boolean; children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-8 px-4 pb-10">
      <div className="-mx-4 stage !rounded-t-none px-4 pb-8 pt-[calc(1rem+env(safe-area-inset-top))] text-white">
        <Link href="/" className="inline-flex min-h-11 items-center"><Logo coach={coach} /></Link>
        <Barbell total={250} unit="lb" className="mt-6 h-28 w-full" />
      </div>
      <div className="flex flex-col gap-6">{children}</div>
    </main>
  );
}
