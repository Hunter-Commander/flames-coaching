import Link from "next/link";
import { Back } from "@/components/back";
import { Credit } from "@/components/credit";
import { ExerciseFilters } from "@/components/exercise-filters";
import { ExerciseRow } from "@/components/exercise-row";
import { allAngles, allEquipment, allHands, allMuscles, exercises, findExercises } from "@/lib/exercises";

export const metadata = { title: "Exercises" };
const PAGE = 40;

export default async function Exercises({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const get = (k: string) => (typeof sp[k] === "string" ? sp[k] : "");
  const f = { q: get("q"), muscle: get("muscle"), equipment: get("equipment"), hands: get("hands"), angle: get("angle"), demo: get("demo") === "1" };
  const { found, close } = findExercises(f);
  const show = Math.max(PAGE, Number.parseInt(get("show")) || 0);
  const more = new URLSearchParams({
    ...(f.q && { q: f.q }), ...(f.muscle && { muscle: f.muscle }), ...(f.equipment && { equipment: f.equipment }),
    ...(f.hands && { hands: f.hands }), ...(f.angle && { angle: f.angle }), ...(f.demo && { demo: "1" }), show: String(show + PAGE),
  });
  return (
    <>
      <div><Back href="/today">Workout</Back><h1>Exercise library</h1></div>
      <ExerciseFilters initial={f} total={exercises.length} muscles={allMuscles} equipment={allEquipment} hands={allHands} angles={allAngles} />
      <div className="flex flex-col gap-3">
        <p className="text-muted" role="status">
          {close && found.length ? "Nothing matches every word. These are the closest." : found.length ? `${found.length.toLocaleString("en")} ${found.length === 1 ? "exercise" : "exercises"}` : "No matches. Remove a filter or try a shorter name."}
        </p>
        {found.length > 0 && <ul className="panel grid gap-x-px overflow-hidden sm:grid-cols-2">
          {found.slice(0, show).map((e) => <ExerciseRow key={e.slug} exercise={e} />)}
        </ul>}
        {found.length > show && <Link className="btn-quiet" scroll={false} href={`/exercises?${more}`}>Show more</Link>}
      </div>
      <Credit />
    </>
  );
}
