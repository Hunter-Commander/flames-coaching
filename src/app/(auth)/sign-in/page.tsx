import { AuthForm } from "@/components/auth-form";
import { ways } from "@/lib/auth";
import { safeNext } from "@/lib/coaching";
export const metadata = { title: "Sign in" };
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string; error?: string; by?: string }> }) {
  const { next, error, by } = await searchParams;
  return <><h1>Sign in</h1><AuthForm mode="in" next={safeNext(next)} ways={ways} problem={error} by={by} /></>;
}
