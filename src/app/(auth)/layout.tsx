import Link from "next/link";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { APP_NAME } from "@/lib/brand";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  if (await getUser()) redirect("/today");
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col gap-10 px-4 py-6">
      <Link href="/" className="font-display text-2xl font-semibold">{APP_NAME}</Link>
      <div className="flex flex-col gap-6">{children}</div>
    </main>
  );
}
