"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { allergens, diets, type Allergen, type Diet, type Eating } from "@/lib/diet";
import { saveEating } from "@/lib/intake-actions";
import { useReady } from "@/lib/use-ready";
import { useRun } from "@/lib/use-run";
import { Choice } from "./choice";

/** What someone eats and what to leave out. The meal plan is picked from this. */
export function EatingForm({ now, next, coach }: { now: Eating | null; next: string; coach?: string }) {
  const [diet, setDiet] = useState<Diet | null>(now?.diet ?? null);
  const [avoid, setAvoid] = useState<Allergen[]>(now?.avoid ?? []);
  const [missing, setMissing] = useState(false);
  const { busy, run, error } = useRun(), ready = useReady(), router = useRouter();
  const flip = (id: Allergen) => setAvoid((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]));
  return (
    <form className="flex flex-col gap-8" onSubmit={(e) => { e.preventDefault(); if (!diet) return setMissing(true); run(() => saveEating({ diet, avoid }), () => router.replace(next)); }}>
      <fieldset disabled={!ready} className="flex min-w-0 flex-col gap-3"><legend className="mb-3 text-lg font-semibold">What do you eat?</legend>
        <div className="grid gap-3 sm:grid-cols-2">{diets.map((d) => <Choice key={d.id} name="diet" on={diet === d.id} pick={() => { setDiet(d.id); setMissing(false); }} title={d.name} detail={d.detail} />)}</div>
        <p className="text-sm">The plans never use beef or pork.</p>
      </fieldset>
      <fieldset disabled={!ready} className="min-w-0"><legend className="mb-3 text-lg font-semibold">Any allergies, or foods to leave out?</legend>
        <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 sm:grid-cols-3">{allergens.map((a) => <Choice key={a.id} many name={a.id} on={avoid.includes(a.id)} pick={() => flip(a.id)} title={a.name} />)}</div>
      </fieldset>
      <div className="flex flex-col gap-3">
        {coach && <p className="text-sm">{coach} sees these answers too, because you share your details. You can turn that off under Coach.</p>}
        {missing && <p role="alert" className="text-danger">Choose what you eat.</p>}{error}
        <button className="btn-primary !min-h-14 text-lg" disabled={busy || !ready}>{busy ? "One moment…" : now ? "Save" : "Make my meal plan"}</button>
      </div>
    </form>
  );
}
