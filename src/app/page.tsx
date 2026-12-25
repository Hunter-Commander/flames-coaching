import Link from "next/link";
import { redirect } from "next/navigation";
import { BarLoader } from "@/components/bar-loader";
import { Credit } from "@/components/credit";
import { getUser } from "@/lib/auth";
import { APP_NAME } from "@/lib/brand";
import { exercises } from "@/lib/exercises";

export default async function Home() {
  if (await getUser()) redirect("/today");
  const points = [
    ["Write a plan", `Pick from ${exercises.length} exercises and set your sets, reps and rest. Or start from a ready-made plan.`],
    ["Log each set", "Last time's numbers are already filled in. Tick a set and the rest timer starts."],
    ["See it add up", "Every exercise keeps its own history and an estimate of your one-rep max."],
  ];
  return (
    <div className="mx-auto flex min-h-dvh max-w-5xl flex-col px-4 sm:px-8">
      <header className="flex items-center justify-between py-5">
        <span className="font-display text-2xl font-semibold">{APP_NAME}</span>
        <Link href="/sign-in" className="btn-text">Sign in</Link>
      </header>
      <main className="flex flex-1 flex-col gap-14 py-8 sm:py-14">
        <section className="flex max-w-2xl flex-col items-start gap-5">
          <h1 className="!text-5xl sm:!text-7xl">Know what to load before you reach the bar.</h1>
          <p className="max-w-lg text-lg text-muted">
            {APP_NAME} is a workout log. It remembers what you lifted last time and tells you which plates to put on today.
          </p>
          <Link href="/sign-up" className="btn-primary">Create an account</Link>
        </section>
        <section className="panel p-5 sm:p-8"><BarLoader /></section>
        <section className="grid gap-8 sm:grid-cols-3">
          {points.map(([title, text]) => (
            <div key={title}><h2>{title}</h2><p className="mt-2 text-muted">{text}</p></div>
          ))}
        </section>
      </main>
      <footer className="py-8"><Credit /></footer>
    </div>
  );
}
