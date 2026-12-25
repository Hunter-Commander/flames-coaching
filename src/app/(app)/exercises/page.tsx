import Form from "next/form";
import Link from "next/link";
import { Credit } from "@/components/credit";
import { allEquipment, allMuscles, searchExercises } from "@/lib/exercises";

export const metadata = { title: "Exercises" };
const PAGE = 60;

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
      <Form action="" key={JSON.stringify(f)} className="grid grid-cols-2 gap-2 sm:grid-cols-[2fr_1fr_1fr_auto] sm:gap-3">
        <input className="field col-span-2 sm:col-span-1" type="search" enterKeyHint="search" name="q" defaultValue={f.q} placeholder="Search by name" aria-label="Search by name" />
        <select className="field" name="muscle" defaultValue={f.muscle} aria-label="Muscle">
          <option value="">Any muscle</option>{allMuscles.map((m) => <option key={m}>{m}</option>)}
        </select>
        <select className="field" name="equipment" defaultValue={f.equipment} aria-label="Equipment">
          <option value="">Any equipment</option>{allEquipment.map((m) => <option key={m}>{m}</option>)}
        </select>
        <button className="btn-primary order-last col-span-2 sm:order-none sm:col-span-1">Search</button>
        <label className="flex min-h-11 items-center gap-2 col-span-2 sm:col-span-4">
          <input type="checkbox" name="demo" value="1" defaultChecked={f.demo} className="size-5 accent-accent" /> Only with a video demo
        </label>
      </Form>
      <section className="flex flex-col gap-3">
        <p className="text-muted" role="status">
          {found.length ? `${found.length} ${found.length === 1 ? "exercise" : "exercises"}` : "No matches. Remove a filter or try a shorter name."}
        </p>
        <ul className="panel divide-y divide-line empty:hidden">
          {found.slice(0, show).map((e) => (
            <li key={e.slug}>
              <Link href={`/exercises/${e.slug}`} prefetch={false} className="flex items-center justify-between gap-4 p-4 hover:bg-sunken sm:px-5">
                <span><span className="block font-medium">{e.name}</span>
                  <span className="text-sm text-muted">{[...e.muscles, ...e.equipment].join(", ")}</span></span>
                {e.poster && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={e.poster} alt="Video demo" loading="lazy" className="aspect-video w-24 shrink-0 rounded object-cover" />
                )}
              </Link>
            </li>
          ))}
        </ul>
        {found.length > show && <Link className="btn-quiet sm:self-start" scroll={false} href={`?${more}`}>Show more</Link>}
      </section>
      <Credit />
    </>
  );
}
