import { questions, type CheckIn } from "@/lib/check-in";
import { fromKg, type Unit } from "@/lib/units";
import { Stat } from "./stat";

const signed = (kg: number, unit: Unit) => { const n = Math.round(fromKg(kg, unit) * 10) / 10; return n ? `${n > 0 ? "+" : "−"}${Math.abs(n)} ${unit}` : "No change"; };

/** What someone answered, the same for them and for their coach. */
export function CheckInView({ item, before, unit, who }: { item: CheckIn; before?: CheckIn; unit: Unit; who?: string }) {
  return (
    <div className="flex flex-col gap-4">
      <p className="flex flex-wrap items-baseline gap-x-3"><Stat className="text-4xl">{`${fromKg(item.kg, unit)} ${unit}`}</Stat>{before && <span className="text-muted">{signed(item.kg - before.kg, unit)} since the last one</span>}</p>
      <dl className="grid grid-cols-3 divide-x divide-line rounded-xl bg-raised py-3 text-center">
        {questions.map((q) => <div key={q.id}><dt className="text-sm text-muted">{q.name}</dt><dd className="font-semibold">{q.answers[item[q.id]]}</dd></div>)}
      </dl>
      {item.note && <p className="whitespace-pre-line break-words">{item.note}</p>}
      {/* eslint-disable-next-line @next/next/no-img-element -- private, so it can't go through the image optimiser */}
      {item.photo && <img src={item.photo} alt={who ? `${who}'s picture` : "Your picture"} width={600} height={800} loading="lazy" className="aspect-3/4 w-full max-w-72 rounded-xl object-cover" />}
    </div>
  );
}
