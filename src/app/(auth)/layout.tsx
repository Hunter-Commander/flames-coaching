import Link from "next/link";
import { redirect } from "next/navigation";
import { Barbell } from "@/components/barbell";
import { getUser } from "@/lib/auth";
import { APP_NAME } from "@/lib/brand";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  if (await getUser()) redirect("/today");
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-8 px-4 pb-10">
      <div className="-mx-4 rounded-b-3xl bg-accent px-4 pb-8 pt-[calc(1rem+env(safe-area-inset-top))] text-white">
        <Link href="/" className="font-display text-2xl font-bold">{APP_NAME}</Link>
        <Barbell total={250} unit="lb" className="mt-6 h-28 w-full" />
      </div>
      <div className="flex flex-col gap-6">{children}</div>
    </main>
  );
}
