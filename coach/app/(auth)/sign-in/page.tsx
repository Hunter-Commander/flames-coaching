import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { mailOn } from "@/lib/mail";
import { getUser, googleOn } from "@/lib/auth";

export const metadata = { title: "Sign in" };

export default async function SignIn({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if (await getUser()) redirect("/");
  return <><div><h1>Coach sign in</h1><p className="mt-1 text-muted">Send routines, set targets and follow your clients&apos; training.</p></div><AuthForm mode="in" home="/" google={googleOn} reset={mailOn} problem={(await searchParams).error} /></>;
}
