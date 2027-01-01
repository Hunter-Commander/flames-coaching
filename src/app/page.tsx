import Link from "next/link";
import { redirect } from "next/navigation";
import { BarLoader } from "@/components/bar-loader";
import { BodyMap } from "@/components/body-map";
import { Cover, LevelChip } from "@/components/program-card";
import { Credit } from "@/components/credit";
import { GoogleStart } from "@/components/google";
import { Logo } from "@/components/logo";
import { getUser, googleOn } from "@/lib/auth";
import { programs } from "@/lib/programs";
import { exercises } from "@/lib/exercises";

/** Real pages of the app with made-up numbers. */
const screens = [
  { src: "/shots/log.webp", title: "Log it in seconds", text: "Last time's numbers sit next to today's. Tap to finish a set and the rest timer starts.", alt: "A squat workout: three sets with weight and reps, beside last time's 100 kg for 8." },
  { src: "/shots/food.webp", title: "Eat for your goal", text: "Set daily calorie and macro targets, then log meals from a list of over 8,000 foods or add your own.", alt: "A day of food: 1,337 kcal left, with protein, carbs and fat so far, and breakfast below." },
  { src: "/shots/progress.webp", title: "See the work add up", text: "Strength charts, personal bests, muscles trained and body weight, all in one place.", alt: "Progress: 3 hours 16 minutes trained this week, a chart of the last 12 weeks and the days trained." },
];

export default async function Home() {
  if (await getUser()) redirect("/today");
  const points = [
    ["Work with a coach", "Get routines, daily targets and feedback from your coach. You choose what they see."],
    ["Follow a program", `${programs.length} programs from beginner to advanced. Each day is laid out, and the reps change as the weeks go on.`],
  ];
  return (
    <div className="welcome overflow-x-clip">
      <div className="relative isolate overflow-hidden">
        <BodyMap view="8 0 84 208" className="fade-down absolute -right-24 top-14 -z-10 h-[44rem] sm:hidden" levels={{ Chest: 1, Shoulders: 0.85, Biceps: 0.6, Core: 0.35, Quadriceps: 0.7, Back: 0.8, Triceps: 0.6, Glutes: 0.5 }} />
        <BodyMap className="fade-down absolute -right-10 -top-6 -z-10 hidden h-[52rem] sm:block" levels={{ Chest: 1, Shoulders: 0.85, Biceps: 0.6, Core: 0.35, Quadriceps: 0.7, Back: 0.8, Triceps: 0.6, Glutes: 0.5 }} />
        <div className="mx-auto flex min-h-[92dvh] max-w-5xl flex-col px-4 pb-10 pt-[env(safe-area-inset-top)] sm:px-8 sm:pb-16">
          <header className="flex items-center justify-between py-4">
            <Logo />
            <Link href="/sign-in" className="flex min-h-11 items-center px-2 font-semibold underline-offset-4 hover:underline">Sign in</Link>
          </header>
          <div className="mt-auto">
            <h1 className="poster max-w-3xl !text-7xl sm:!text-[10rem]">Bring the fire</h1>
            <p className="mt-5 max-w-md text-lg text-muted">Train on your coach's routines or a ready-made program. Log every set, and know what to beat next time.</p>
            <div className="mt-7 flex flex-col gap-pair sm:flex-row sm:flex-wrap">
              <Link href="/sign-up" className="btn-primary !min-h-14 text-lg sm:!px-10">Create an account</Link>
              {googleOn && <GoogleStart />}
            </div>
          </div>
        </div>
      </div>
      <main className="mx-auto flex max-w-5xl flex-col gap-16 px-4 py-14 sm:px-8 sm:py-20">
        <section aria-label="Inside the app">
          <ul className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 [scroll-padding-inline:1rem] [scrollbar-width:none] sm:-mx-8 sm:px-8 md:mx-0 md:grid md:grid-cols-3 md:gap-6 md:overflow-visible md:px-0">
            {screens.map((x) => (
              <li key={x.src} className="flex w-[82%] max-w-80 shrink-0 snap-start flex-col gap-5 md:w-auto md:max-w-none">
                <div className="flex-1"><h2>{x.title}</h2><p className="mt-2 text-muted">{x.text}</p></div>
                <img src={x.src} alt={x.alt} width={780} height={1252} loading="lazy" className="h-auto w-full rounded-(--corner) border border-line" />
              </li>
            ))}
          </ul>
          <p className="mt-4 text-sm text-muted">Shown with sample numbers.</p>
        </section>
        <div className="grid gap-8 sm:grid-cols-2">{points.map(([title, text]) => <div key={title}><h2>{title}</h2><p className="mt-2 text-muted">{text}</p></div>)}</div>
        <div>
          <h2 className="poster !text-5xl sm:!text-7xl">Pick your program</h2>
          <ul className="mt-6 grid gap-4 md:grid-cols-2">
            {programs.map((p) => (
              <li key={p.id} className="panel overflow-hidden"><Cover program={p}><span><LevelChip level={p.level} /></span><h3 className="poster mt-3 !text-4xl sm:!text-5xl">{p.name}</h3><p className="mt-2 max-w-sm text-muted">{p.blurb}</p></Cover></li>
            ))}
          </ul>
        </div>
        <div className="panel p-edge sm:p-10"><h2 className="poster mb-8 !text-5xl sm:!text-7xl">Load the bar right</h2><BarLoader /></div>
        <p className="text-muted">{exercises.length} exercises, each mapped to the muscles it works.</p>
      </main>
      <footer className="mx-auto max-w-5xl px-4 pb-10 sm:px-8"><Credit /></footer>
    </div>
  );
}
