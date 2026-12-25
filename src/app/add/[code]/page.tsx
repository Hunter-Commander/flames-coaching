import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { AddFriend } from "@/components/friend-buttons";
import { getUser } from "@/lib/auth";
import { APP_NAME } from "@/lib/brand";
import { getPersonByCode, getStanding } from "@/lib/friend-queries";

export const metadata = { title: "Friend invite", robots: { index: false } };

export default async function Invite({ params }: { params: Promise<{ code: string }> }) {
  const code = (await params).code;
  const [user, person] = await Promise.all([getUser(), getPersonByCode(code)]);
  const standing = user && person ? await getStanding(user.id, person.id) : null;
  const next = encodeURIComponent(`/add/${code}`);
  const shared = `You'll see each other's finished workouts, including past ones. Food, body weight and notes stay private.`;
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-10 px-4 pb-10 pt-[calc(1rem+env(safe-area-inset-top))]">
      <Link href={user ? "/today" : "/"} className="poster text-2xl">{APP_NAME}</Link>
      {!person ? (
        <div className="flex flex-col items-start gap-4"><h1>This link doesn&apos;t work</h1><p className="text-muted">It may have been replaced. Ask your friend to send their current link.</p><Link href={user ? "/friends" : "/"} className="btn-quiet">{user ? "Go to Friends" : `Go to ${APP_NAME}`}</Link></div>
      ) : (
        <div className="flex flex-col gap-5">
          <Avatar name={person.name} className="size-20 text-3xl" />
          {!user ? (
            <>
              <h1 className="break-words">{person.name} wants to train with you on {APP_NAME}</h1>
              <p className="text-muted">Log your workouts and follow each other&apos;s progress. Create an account first, then ask to be friends.</p>
              <Link href={`/sign-up?next=${next}`} className="btn-light !min-h-14 text-lg">Create an account</Link>
              <Link href={`/sign-in?next=${next}`} className="btn-quiet">I already have one</Link>
            </>
          ) : standing === "self" ? (
            <><h1>This is your own link</h1><p className="text-muted">Send it to a friend. When they open it, they can ask to be friends.</p><Link href="/friends/people" className="btn-light">Back to friends</Link></>
          ) : standing === "friends" ? (
            <><h1 className="break-words">You and {person.name} are friends</h1><Link href={`/friends?who=${person.id}`} className="btn-light">See their workouts</Link></>
          ) : standing === "sent" ? (
            <><h1 className="break-words">Waiting for {person.name}</h1><p className="text-muted">Your request is sent. Once it&apos;s accepted, their workouts show up in your feed.</p><Link href="/friends" className="btn-light">Go to Friends</Link></>
          ) : (
            <><h1 className="break-words">{standing === "received" ? `${person.name} wants to be friends` : `Add ${person.name}?`}</h1><p className="text-muted">{standing === "received" ? shared : `Once ${person.name} accepts: ${shared[0].toLowerCase()}${shared.slice(1)}`}</p>
              <AddFriend code={code} label={standing === "received" ? "Accept" : "Ask to be friends"} /><Link href="/today" className="btn-quiet">Not now</Link></>
          )}
        </div>
      )}
    </main>
  );
}
