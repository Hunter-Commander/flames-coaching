import Link from "next/link";
import { redirect } from "next/navigation";
import { BarLoader } from "@/components/bar-loader";
import { BodyMap } from "@/components/body-map";
import { Cover, LevelChip } from "@/components/program-card";
import { Credit } from "@/components/credit";
import { getUser } from "@/lib/auth";
import { APP_NAME } from "@/lib/brand";
import { programs } from "@/lib/programs";
import { exercises } from "@/lib/exercises";

export default async function Home() {
  if (await getUser()) redirect("/today");
  const points = [
    ["Follow a program", `${programs.length} programs from beginner to advanced. Each day is laid out, and the reps change as the weeks go on.`],
    ["Log it in seconds", "Last time's numbers sit next to today's. Tap to finish a set and the rest timer starts."],
    ["Eat for your goal", "Set daily calorie and macro targets, then log meals from a list of over 8,000 foods or add your own."],
    ["Work with a coach", "Coaches invite clients with a private link, send them routines and comment on their workouts. Clients choose what else to share."],
    ["See the work add up", "Strength charts, personal bests, muscles trained and body weight, all in one place."],
  ];
  return (
    <div className="overflow-x-clip">
      <div className="relative isolate overflow-hidden bg-[radial-gradient(90%_70%_at_80%_20%,#34343c,#09090a_75%)]">
        <BodyMap view="8 0 84 208" className="absolute -right-24 top-14 -z-10 h-[44rem] sm:hidden" levels={{ Chest: 1, Shoulders: 0.85, Biceps: 0.6, Core: 0.35, Quadriceps: 0.7, Back: 0.8, Triceps: 0.6, Glutes: 0.5 }} />
        <BodyMap className="absolute -right-10 -top-6 -z-10 hidden h-[52rem] sm:block" levels={{ Chest: 1, Shoulders: 0.85, Biceps: 0.6, Core: 0.35, Quadriceps: 0.7, Back: 0.8, Triceps: 0.6, Glutes: 0.5 }} />
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-bg via-bg/60 to-bg/10" />
        <div className="mx-auto flex min-h-[92dvh] max-w-5xl flex-col px-4 pb-10 pt-[env(safe-area-inset-top)] sm:px-8 sm:pb-16">
          <header className="flex items-center justify-between py-4">
            <span className="poster text-2xl">{APP_NAME}</span>
            <Link href="/sign-in" className="flex min-h-11 items-center px-2 font-semibold underline-offset-4 hover:underline">Sign in</Link>
          </header>
          <div className="mt-auto">
            <h1 className="poster max-w-3xl !text-7xl sm:!text-9xl">Know what to lift today</h1>
            <p className="mt-5 max-w-md text-lg text-muted">Training programs and a fast workout log in one app. It remembers every set, so you know what to beat.</p>
            <Link href="/sign-up" className="btn-light mt-7 !min-h-14 w-full text-lg sm:w-auto sm:!px-10">Create an account</Link>
          </div>
        </div>
      </div>
      <main className="mx-auto flex max-w-5xl flex-col gap-16 px-4 py-14 sm:px-8 sm:py-20">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">{points.map(([title, text]) => <div key={title}><h2>{title}</h2><p className="mt-2 text-muted">{text}</p></div>)}</div>
        <div>
          <h2 className="poster !text-5xl sm:!text-7xl">Pick your program</h2>
          <ul className="mt-6 grid gap-4 md:grid-cols-2">
            {programs.map((p) => (
              <li key={p.id} className="panel overflow-hidden"><Cover program={p}><span><LevelChip level={p.level} /></span><h3 className="poster mt-3 text-5xl">{p.name}</h3><p className="mt-2 max-w-sm text-muted">{p.blurb}</p></Cover></li>
            ))}
          </ul>
        </div>
        <div className="panel p-5 sm:p-10"><h2 className="poster mb-8 !text-5xl sm:!text-7xl">Load the bar right</h2><BarLoader /></div>
        <p className="text-muted">{exercises.length} exercises, each mapped to the muscles it works.</p>
      </main>
      <footer className="mx-auto max-w-5xl px-4 pb-10 sm:px-8"><Credit /></footer>
    </div>
  );
}
