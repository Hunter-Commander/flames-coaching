import { notFound } from "next/navigation";
import { AuthFrame } from "@/components/auth-frame";
import { ResetForm } from "@/components/reset-forms";
import { mailOn } from "@/lib/mail";
// The address holds the secret from the email, so it's never passed on to another page.
export const metadata = { title: "Choose a new password", referrer: "no-referrer" };
export default async function Page({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  if (!mailOn) notFound();
  return <AuthFrame coach><h1>Choose a new password</h1><ResetForm token={(await searchParams).token} /></AuthFrame>;
}
