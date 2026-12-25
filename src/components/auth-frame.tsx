import Link from "next/link";
import { APP_NAME } from "@/lib/brand";
import { Barbell } from "./barbell";

export function AuthFrame({ area, children }: { area?: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-8 px-4 pb-10">
      <div className="-mx-4 stage !rounded-t-none px-4 pb-8 pt-[calc(1rem+env(safe-area-inset-top))] text-white">
        <Link href="/" className="poster text-2xl">{APP_NAME}</Link>{area && <span className="ml-2.5 text-lg font-semibold text-muted">{area}</span>}
        <Barbell total={250} unit="lb" className="mt-6 h-28 w-full" />
      </div>
      <div className="flex flex-col gap-6">{children}</div>
    </main>
  );
}
