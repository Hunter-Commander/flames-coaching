import Link from "next/link";
import { BodyMap } from "@/components/body-map";
import { Credit } from "@/components/credit";
import { ExerciseFilters } from "@/components/exercise-filters";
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
      <h1>Exercises</h1>
      <ExerciseFilters initial={f} muscles={allMuscles} equipment={allEquipment} />
      <div className="flex flex-col gap-3">
        <p className="text-muted" role="status">
          {found.length ? `${found.length} ${found.length === 1 ? "exercise" : "exercises"}` : "No matches. Remove a filter or try a shorter name."}
        </p>
        <ul className="grid gap-2 sm:grid-cols-2">
          {found.slice(0, show).map((e) => (
            <li key={e.slug}>
              <Link href={`/exercises/${e.slug}`} prefetch={false} className="panel flex h-full items-center gap-4 p-3 pr-4 transition hover:bg-raised active:scale-[0.99]">
                {e.poster
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img src={e.poster} alt="Has a video" loading="lazy" className="h-16 w-20 shrink-0 rounded-xl object-cover" />
                  : <span className="grid h-16 w-20 shrink-0 place-items-center rounded-xl bg-sunken" aria-hidden><BodyMap className="h-14" levels={Object.fromEntries([...e.secondary.map((m) => [m, 0.3]), ...e.muscles.map((m) => [m, 1])])} /></span>}
                <span className="flex-1"><span className="block font-semibold leading-snug">{e.name}</span>
                  <span className="text-sm text-muted">{[...e.muscles, ...e.equipment].join(", ")}</span></span>
                <Icon name="next" className="size-5 text-muted" />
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
