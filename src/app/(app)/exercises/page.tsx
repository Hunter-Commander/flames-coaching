import Link from "next/link";
import { Back } from "@/components/back";
import { Credit } from "@/components/credit";
import { ExerciseFilters } from "@/components/exercise-filters";
import { Thumb } from "@/components/thumb";
import { Icon } from "@/components/icon";
import { allEquipment, allMuscles, searchExercises } from "@/lib/exercises";

export const metadata = { title: "Exercises" };
const PAGE = 40;

export default async function Exercises({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const get = (k: string) => (typeof sp[k] === "string" ? sp[k] : "");
  const f = { q: get("q"), muscle: get("muscle"), equipment: get("equipment"), demo: get("demo") === "1" };
  const found = searchExercises(f);
  const show = Math.max(PAGE, Number.parseInt(get("show")) || 0);
  const more = new URLSearchParams({
    ...(f.q && { q: f.q }), ...(f.muscle && { muscle: f.muscle }), ...(f.equipment && { equipment: f.equipment }),
    ...(f.demo && { demo: "1" }), show: String(show + PAGE),
  });
  return (
    <>
      <div><Back href="/today">Workout</Back><h1>Exercise library</h1></div>
      <ExerciseFilters initial={f} muscles={allMuscles} equipment={allEquipment} />
      <div className="flex flex-col gap-3">
        <p className="text-muted" role="status">
          {found.length ? `${found.length} ${found.length === 1 ? "exercise" : "exercises"}` : "No matches. Remove a filter or try a shorter name."}
        </p>
        <ul className="panel grid gap-x-px overflow-hidden sm:grid-cols-2">
          {found.slice(0, show).map((e) => (
            <li key={e.slug} className="-mb-px border-b border-line">
              <Link href={`/exercises/${e.slug}`} prefetch={false} className="flex h-full items-center gap-4 px-edge py-3 transition hover:bg-raised">
                <Thumb exercise={e} className="size-14" />
                <span className="flex-1"><span className="block font-semibold leading-snug">{e.name}</span>
                  <span className="text-sm text-muted">{[...e.muscles, ...e.equipment].join(", ")}</span></span>
                <Icon name="next" className="size-4 text-muted" />
              </Link>
            </li>
          ))}
        </ul>
        {found.length > show && <Link className="btn-quiet" scroll={false} href={`/exercises?${more}`}>Show more</Link>}
      </div>
      <Credit />
    </>
  );
}
