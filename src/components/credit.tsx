import Link from "next/link";

/** Required by the licences of the exercise data. Keep it visible in the app. */
export function Credit() {
  return (
    <div className="text-sm text-muted">
      <p className="mb-1 flex gap-5"><Link className="link inline-flex min-h-11 items-center" href="/privacy">Privacy</Link><Link className="link inline-flex min-h-11 min-w-11 items-center" href="/terms">Terms</Link></p>
      <p>
      Exercise data by <a className="underline" href="https://movekit.com" rel="noopener">MoveKit</a>, licensed under{" "}
      <a className="underline" href="https://creativecommons.org/licenses/by/4.0/" rel="noopener nofollow">CC BY 4.0</a>.
      Shortened and merged for this app with exercises from{" "}
      <a className="underline" href="https://github.com/yuhonas/free-exercise-db" rel="noopener">Free Exercise DB</a> (public domain),{" "}
      <a className="underline" href="https://github.com/longhaul-fitness/exercises" rel="noopener">Longhaul Fitness</a> (MIT) and our own list of grips and angles.
      </p>
    </div>
  );
}
