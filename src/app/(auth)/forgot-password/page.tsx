import { notFound } from "next/navigation";
import { ForgotForm } from "@/components/reset-forms";
import { mailOn } from "@/lib/mail";
export const metadata = { title: "Forgot password" };
export default function Page() {
  if (!mailOn) notFound();
  return <><div><h1>Forgot password</h1><p className="mt-1 text-muted">Enter your email and we&apos;ll send a link to choose a new one.</p></div><ForgotForm /></>;
}
