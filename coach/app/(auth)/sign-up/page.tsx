import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { getUser, googleOn } from "@/lib/auth";
import { turnOnCoaching } from "~/lib/actions";

export const metadata = { title: "Create a coach account" };

export default async function SignUp() {
  if (await getUser()) redirect("/");
  return <><div><h1>Create a coach account</h1><p className="mt-1 text-muted">Clients see your name when you invite them.</p></div><AuthForm mode="up" home="/" google={googleOn} welcome={turnOnCoaching} /></>;
}
