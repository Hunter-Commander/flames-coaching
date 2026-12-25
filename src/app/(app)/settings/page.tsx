import Link from "next/link";
import { AccountForms, SignOut } from "@/components/account";
import { Avatar } from "@/components/avatar";
import { Credit } from "@/components/credit";
import { Icon } from "@/components/icon";
import { Submit } from "@/components/submit";
import { setUnit } from "@/lib/actions";
import { requireUser } from "@/lib/auth";
import { startCoaching } from "@/lib/coach-actions";
import { getNews, getProfile } from "@/lib/coach-queries";

export const metadata = { title: "Settings" };

export default async function Settings() {
  const user = await requireUser(), [profile, news] = await Promise.all([getProfile(user.id), getNews(user.id)]);
  return (
    <>
      <h1>Settings</h1>
      <section aria-label="Account" className="panel flex flex-wrap items-center gap-4 p-edge">
        <Avatar name={user.name} className="size-14 text-xl" />
        <div className="min-w-0 flex-1 basis-48"><h2 className="break-words">{user.name}</h2><p className="break-words text-muted">{user.email}</p></div>
        <SignOut />
      </section>
      <section className="panel flex flex-wrap items-center justify-between gap-4 p-edge">
        <div><h2>Weights</h2><p className="text-sm text-muted">Past workouts are converted too.</p></div>
        <div className="flex w-full max-w-sm well rounded-full p-1 sm:w-80">
          {(["kg", "lb"] as const).map((u) => (
            <form key={u} className="flex-1" action={setUnit.bind(null, u)}>
              <Submit className={`btn-text !min-h-11 w-full !rounded-full ${user.unit === u ? "pill !text-ink" : ""}`}>
                {u === "kg" ? "Kilograms" : "Pounds"}{user.unit === u && <span className="sr-only"> (selected)</span>}
              </Submit>
            </form>
          ))}
        </div>
      </section>
      {profile.coaching ? (
        <Link href="/coach/clients" className="panel flex items-center gap-4 p-edge transition hover:brightness-125">
          <span className="min-w-0 flex-1"><span className="block text-lg font-semibold leading-snug">Your clients</span><span className="block text-sm text-muted">Send routines, set targets and see their training.</span></span>
          {news.fromClients > 0 && <span className="shrink-0 rounded-full bg-accent px-2.5 py-1 text-sm font-semibold leading-none text-on-accent">{news.fromClients} new</span>}
          <Icon name="next" className="size-5 shrink-0 text-muted" />
        </Link>
      ) : (
        <section className="panel flex flex-wrap items-center justify-between gap-4 p-edge">
          <div className="min-w-0 flex-1 basis-56"><h2>Do you coach people?</h2><p className="text-sm text-muted">Invite clients and send them routines.</p></div>
          <form action={startCoaching}><Submit className="btn-quiet">Start coaching</Submit></form>
        </section>
      )}
      <AccountForms />
      <Credit />
    </>
  );
}
