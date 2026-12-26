import { mealNames, whole, type Macros } from "@/lib/food";
import { mealShares } from "@/lib/intake";

/** A day's targets spread over its meals, as a starting point. */
export function MealSplit({ targets }: { targets: Macros }) {
  return (
    <table className="w-full text-left tabular-nums">
      <thead className="text-sm text-muted"><tr><th className="pb-2 font-medium">Meal</th><th className="pb-2 text-right font-medium">Calories</th><th className="pb-2 text-right font-medium">Protein</th></tr></thead>
      <tbody className="divide-y divide-line">
        {mealShares.map(([meal, part]) => (
          <tr key={meal}><td className="py-2.5 font-medium">{mealNames[meal]}</td><td className="py-2.5 text-right">{whole(targets.kcal * part)}</td><td className="py-2.5 text-right">{whole(targets.protein * part)} g</td></tr>
        ))}
      </tbody>
    </table>
  );
}
