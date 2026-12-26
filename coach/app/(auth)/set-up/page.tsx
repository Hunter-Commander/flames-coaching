import { redirect } from "next/navigation";
import { SignOut } from "@/components/account";
import { Submit } from "@/components/submit";
import { getUser } from "@/lib/auth";
import { getProfile } from "@/lib/coach-queries";
import { startCoaching } from "~/lib/actions";

export const metadata = { title: "Set up coaching" };

/** For people who signed in with an account made in Flames Coaching. Coaching is only ever turned on by choice. */
export default async function SetUp() {
  const user = await getUser();
  if (!user) redirect("/sign-in");
  if ((await getProfile(user.id)).coaching) redirect("/clients");
  return (
    <>
      <div><h1>Set up coaching?</h1><p className="mt-1 break-words text-muted">You&apos;re signed in as {user.email}, which isn&apos;t a coach account yet. Your own training in Flames Coaching stays as it is, and clients never see it.</p></div>
      <form action={startCoaching}><Submit className="btn-primary !min-h-14 w-full text-lg">Start coaching</Submit></form>
      <div className="flex flex-wrap items-center gap-3 text-muted">Not you? <SignOut /></div>
    </>
  );
}
