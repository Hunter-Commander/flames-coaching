import Link from "next/link";
import { redirect } from "next/navigation";
import { BarLoader } from "@/components/bar-loader";
import { BodyMap } from "@/components/body-map";
import { Credit } from "@/components/credit";
import { getUser } from "@/lib/auth";
import { APP_NAME } from "@/lib/brand";
import { exercises } from "@/lib/exercises";

export default async function Home() {
  if (await getUser()) redirect("/today");
  const points = [
    ["It picks up where you left off", "Last time's weights are already filled in. Hit every rep and it suggests the next step up."],
    ["One set at a time", "Big buttons, a rest timer that starts itself, and the plates to load for the next set."],
    ["You'll know when it's a best", "A set that beats your previous best is marked the moment you complete it."],
  ];
  return (
    <div className="overflow-x-clip">
      <div className="bg-accent text-white">
        <div className="mx-auto max-w-5xl px-4 pb-10 pt-[env(safe-area-inset-top)] sm:px-8 sm:pb-16">
          <header className="flex items-center justify-between py-4">
            <span className="font-display text-2xl font-bold">{APP_NAME}</span>
            <Link href="/sign-in" className="flex min-h-11 items-center px-2 font-semibold underline-offset-4 hover:underline">Sign in</Link>
          </header>
          <h1 className="mt-8 max-w-3xl !text-6xl !leading-[0.95] sm:mt-14 sm:!text-8xl">Know what to load before you reach the bar.</h1>
          <p className="mt-5 max-w-lg text-lg">{APP_NAME} is a workout log. It remembers what you lifted last time and tells you which plates to put on today.</p>
          <Link href="/sign-up" className="btn-light mt-7">Create an account</Link>
        </div>
        <div className="bg-[#8f1f15]"><div className="mx-auto max-w-5xl px-4 py-8 sm:px-8 sm:py-12"><BarLoader /></div></div>
      </div>
      <main className="mx-auto grid max-w-5xl items-center gap-10 px-4 py-14 sm:grid-cols-2 sm:px-8 sm:py-20">
        <div className="flex flex-col gap-8">
          {points.map(([title, text]) => <div key={title}><h2>{title}</h2><p className="mt-2 text-muted">{text}</p></div>)}
        </div>
        <div className="panel p-6 sm:p-8">
          <BodyMap className="mx-auto h-72 w-full" levels={{ Quadriceps: 1, Glutes: 0.8, Chest: 0.7, Back: 0.6, Triceps: 0.35, Hamstrings: 0.4, Shoulders: 0.3 }} />
          <h2 className="mt-6">See what you trained</h2>
          <p className="mt-2 text-muted">{exercises.length} exercises, each mapped to the muscles it works.</p>
        </div>
      </main>
      <footer className="mx-auto max-w-5xl px-4 pb-10 sm:px-8"><Credit /></footer>
    </div>
  );
}
