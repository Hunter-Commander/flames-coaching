import { BAR, platesPerSide, type Unit } from "@/lib/units";

// Competition plate colours. [height, width, colour]
const STYLE: Record<Unit, Record<number, [number, number, string]>> = {
  kg: {
    25: [100, 13, "#d33a2c"], 20: [100, 11, "#2f68d0"], 15: [88, 10, "#e6b422"], 10: [74, 9, "#2f9159"],
    5: [54, 7, "#dfe3e6"], 2.5: [42, 5, "#d33a2c"], 1.25: [34, 4, "#8d989f"],
  },
  lb: {
    45: [100, 12, "#2f68d0"], 35: [88, 11, "#e6b422"], 25: [74, 9, "#2f9159"], 10: [54, 7, "#dfe3e6"],
    5: [42, 5, "#d33a2c"], 2.5: [34, 4, "#8d989f"],
  },
};

/** A loaded bar. `side` draws one sleeve only, for tight spaces. */
export function Barbell({ total, unit, side = false, className }: {
  total: number; unit: Unit; side?: boolean; className?: string;
}) {
  const { plates } = platesPerSide(total, unit);
  const width = 340, half = 118; // Collar position measured from the centre.
  let x = half + 7;
  const drawn = plates.map((p, i) => {
    const [h, w, fill] = STYLE[unit][p];
    const at = x;
    x += w + 1.5;
    return { key: i, h, w, fill, at };
  });
  const sleeve = Math.max(x + 6, half + 52);
  const extent = Math.max(width / 2, sleeve + 2);
  const sleeveArt = (
    <>
      <rect x={half} y={51.5} width={sleeve - half} height={7} rx={1.5} fill="#9aa5ac" />
      <rect x={half} y={46} width={6} height={18} rx={1.5} fill="#7d8991" />
      {drawn.map((d) => (
        <rect key={`${d.key}-${d.fill}`} className="plate" style={{ animationDelay: `${d.key * 60}ms` }} x={d.at} y={55 - d.h / 2} width={d.w} height={d.h} rx={2} fill={d.fill}
          stroke="#15181b" strokeOpacity={0.35} strokeWidth={0.75} />
      ))}
    </>
  );
  return (
    <svg viewBox={side ? `${half - 26} 0 ${extent - half + 26} 110` : `${-extent} 0 ${extent * 2} 110`}
      className={className} role="img" aria-label={describePlates(total, unit)}>
      <rect x={-half} y={53} width={half * 2} height={4} fill="#aeb7bd" />
      {sleeveArt}
      {!side && <g transform="scale(-1 1)">{sleeveArt}</g>}
    </svg>
  );
}

export function describePlates(total: number, unit: Unit) {
  if (total < BAR[unit]) return `Lighter than a ${BAR[unit]} ${unit} bar`;
  const { plates, short } = platesPerSide(total, unit);
  const rest = short ? `, ${short} ${unit} short` : "";
  return plates.length ? `${plates.join(" + ")} each side${rest}` : `Empty ${BAR[unit]} ${unit} bar${rest}`;
}
