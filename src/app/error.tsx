"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="mx-auto flex max-w-md flex-col items-start gap-4 px-4 py-24">
      <h1>That didn&apos;t load</h1>
      <p className="text-muted">Something failed on our side. Your saved workouts are not affected.</p>
      <button className="btn-primary" onClick={reset}>Try again</button>
    </main>
  );
}
