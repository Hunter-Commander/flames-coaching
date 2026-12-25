import type { Unit } from "@/lib/units";

export const otherUnit = (unit: Unit): Unit => (unit === "kg" ? "lb" : "kg");

/** Flips one exercise between kg and lb. The visible pill is small, so the tap area reaches past it. */
export function UnitToggle({ unit, exercise, className = "w-full", ...rest }: { unit: Unit; exercise: string } & React.ComponentProps<"button">) {
  return (
    <button {...rest} className={`well relative mx-auto grid h-8 max-w-20 touch-manipulation grid-cols-2 rounded-full p-0.5 text-sm font-semibold after:absolute after:inset-x-0 after:-inset-y-1.5 ${className}`}
      aria-label={`${exercise} is in ${unit}. Switch to ${otherUnit(unit)}`}>
      <span aria-hidden className={`pill absolute inset-y-0.5 left-0.5 w-[calc(50%-0.125rem)] rounded-full transition-transform duration-200 motion-reduce:transition-none ${unit === "lb" ? "translate-x-full" : ""}`} />
      {(["kg", "lb"] as const).map((u) => <span key={u} aria-hidden className={`relative grid place-items-center ${u === unit ? "text-ink" : "text-muted"}`}>{u}</span>)}
    </button>
  );
}
