import { AuthForm } from "@/components/auth-form";
import { mailOn } from "@/lib/mail";
import { googleOn } from "@/lib/auth";
import { safeNext } from "@/lib/coaching";
export const metadata = { title: "Sign in" };
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next, error } = await searchParams;
  return <><h1>Sign in</h1><AuthForm mode="in" next={safeNext(next)} google={googleOn} reset={mailOn} problem={error} /></>;
}
