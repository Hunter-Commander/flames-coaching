import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { InviteLink, RemoveButton, SharingSwitch } from "@/components/friend-buttons";
import { requireUser } from "@/lib/auth";
import { getPeople, getProfile } from "@/lib/friend-queries";

export const metadata = { title: "Add and manage friends" };

export default async function People() {
  const user = await requireUser();
  const [people, profile] = await Promise.all([getPeople(user.id), getProfile(user.id)]);
  return (
    <>
      <div><Link href="/friends" className="text-muted hover:underline">Friends</Link><h1>Add and manage</h1></div>
      <section className="panel flex flex-col gap-4 p-5 sm:p-6">
        <div><h2>Add a friend</h2><p className="mt-1 text-muted">Send them your link. If you have theirs, open it instead.</p></div>
        <InviteLink code={profile.code} />
      </section>
      {people.sent.length > 0 && (
        <section aria-label="Waiting" className="flex flex-col gap-3">
          <h2>Waiting for an answer</h2>
          <ul className="panel divide-y divide-line">{people.sent.map((p) => <li key={p.id} className="flex items-center gap-3 p-3 pl-4"><Avatar name={p.name} /><span className="min-w-0 flex-1 break-words font-semibold">{p.name}</span><RemoveButton person={p} sent /></li>)}</ul>
        </section>
      )}
      <section aria-label="Your friends" className="flex flex-col gap-3">
        <h2>Your friends</h2>
        {people.friends.length ? <ul className="panel divide-y divide-line">{people.friends.map((p) => (
          <li key={p.id} className="flex items-center gap-1 p-3 pl-4"><Link href={`/friends?who=${p.id}`} className="flex min-w-0 flex-1 items-center gap-3 hover:underline"><Avatar name={p.name} /><span className="min-w-0 break-words font-semibold">{p.name}</span></Link><RemoveButton person={p} /></li>
        ))}</ul> : <p className="panel p-5 text-muted">No friends yet. People show up here once you accept them, or they accept you.</p>}
      </section>
      <section className="panel flex flex-col gap-4 p-5 sm:p-6">
        <h2>What friends see</h2>
        <SharingSwitch on={profile.sharing} />
        <p className="text-sm text-muted">Shared workouts include past ones, with the time, exercises and weights. Food, body weight and notes are never shared. To hide one workout, open it and turn off “Show to friends”.</p>
      </section>
    </>
  );
}
