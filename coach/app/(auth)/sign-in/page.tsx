import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { getUser } from "@/lib/auth";

export const metadata = { title: "Sign in" };

export default async function SignIn() {
  if (await getUser()) redirect("/");
  return <><div><h1>Coach sign in</h1><p className="mt-1 text-muted">Send routines, set targets and follow your clients&apos; training.</p></div><AuthForm mode="in" home="/" /></>;
}
