import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { JoinButton } from "@/components/coach-buttons";
import { getUser } from "@/lib/auth";
import { Logo } from "@/components/logo";
import { APP_NAME } from "@/lib/brand";
import { getIntake } from "@/lib/intake-queries";
import { getCoachByCode, getMyCoach, getStanding } from "@/lib/coach-queries";

export const metadata = { title: "Coach invite", robots: { index: false } };

export default async function Join({ params }: { params: Promise<{ code: string }> }) {
  const code = (await params).code;
  const [user, coach] = await Promise.all([getUser(), getCoachByCode(code)]);
  const standing = user && coach ? await getStanding(user.id, coach.id) : null;
  const current = user && standing === "taken" ? await getMyCoach(user.id) : null;
  const asked = standing !== "client" || (await getIntake(user!.id)).asked;
  const next = encodeURIComponent(`/join/${code}`);
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-10 px-4 pb-10 pt-[calc(1rem+env(safe-area-inset-top))]">
      <Link href={user ? "/today" : "/"} className="flex min-h-11 items-center self-start"><Logo /></Link>
      {!coach ? (
        <div className="flex flex-col items-start gap-4"><h1>This link doesn&apos;t work</h1><p className="text-muted">It may have been replaced. Ask your coach to send their current link.</p><Link href={user ? "/coach" : "/"} className="btn-quiet">{user ? "Go to Coach" : `Go to ${APP_NAME}`}</Link></div>
      ) : (
        <div className="flex flex-col gap-5">
          <Avatar name={coach.name} image={coach.image} className="size-20 bg-raised text-3xl" />
          {!user ? (
            <>
              <h1 className="break-words">{coach.name} wants to coach you on {APP_NAME}</h1>
              <p className="text-muted">Get routines from your coach, log your workouts, and get feedback on them. Create an account first, then join.</p>
              <Link href={`/sign-up?next=${next}`} className="btn-primary !min-h-14 text-lg">Create an account</Link>
              <Link href={`/sign-in?next=${next}`} className="btn-quiet">I already have one</Link>
            </>
          ) : standing === "self" ? (
            <><h1>This is your own link</h1><p className="text-muted">You can&apos;t be your own coach.</p><Link href="/coach" className="btn-primary">Go to Coach</Link></>
          ) : standing === "client" ? (
            <><h1 className="break-words">{coach.name} is your coach</h1><p className="text-muted">Routines and feedback show up in your Coach section. You choose there whether to share food and body weight too.</p>{asked ? <Link href="/coach" className="btn-primary">Go to Coach</Link> : <Link href="/welcome" className="btn-primary">Build my nutrition plan</Link>}</>
          ) : standing === "taken" ? (
            <><h1 className="break-words">You already train with {current?.name}</h1><p className="text-muted">You can have one coach at a time. To switch to {coach.name}, leave {current?.name} first, then open this link again.</p><Link href="/coach" className="btn-primary">Go to Coach</Link></>
          ) : (
            <>
              <h1 className="break-words">Train with {coach.name}?</h1>
              <p className="text-muted">{coach.name} will see your finished workouts, including past ones, and can comment and send you routines.</p>
              <p className="text-muted">Food and body weight stay private unless you turn them on later. You can leave at any time.</p>
              <JoinButton code={code} name={coach.name} /><Link href="/today" className="btn-quiet">Not now</Link>
            </>
          )}
        </div>
      )}
    </main>
  );
}
