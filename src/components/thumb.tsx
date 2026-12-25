import type { ExerciseSummary } from "@/lib/exercises";
import { BodyMap, closeUp } from "./body-map";

/** Round picture of an exercise: a frame of its video, or the muscles it works. */
export function Thumb({ exercise, className = "size-12" }: { exercise: ExerciseSummary; className?: string }) {
  return exercise.poster
    // eslint-disable-next-line @next/next/no-img-element
    ? <img src={exercise.poster} alt="" loading="lazy" className={`${className} shrink-0 rounded-full object-cover`} />
    : <span className={`${className} grid shrink-0 place-items-center overflow-hidden rounded-full bg-raised`} aria-hidden>
        <BodyMap className="size-full" view={closeUp(exercise.muscles[0])} levels={Object.fromEntries(exercise.muscles.map((m) => [m, 1]))} />
      </span>;
}
