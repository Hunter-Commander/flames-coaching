import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { getUser, ways } from "@/lib/auth";

export const metadata = { title: "Sign in" };

export default async function SignIn({ searchParams }: { searchParams: Promise<{ error?: string; by?: string }> }) {
  if (await getUser()) redirect("/");
  const { error, by } = await searchParams;
  return <><div><h1>Coach sign in</h1><p className="mt-1 text-muted">Send routines, set targets and follow your clients&apos; training.</p></div><AuthForm mode="in" home="/" ways={ways} problem={error} by={by} /></>;
}
