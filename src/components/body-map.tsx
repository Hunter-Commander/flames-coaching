const both = {
  Shoulders: "M67 38Q79 38 80 51Q79 58 75 58Q67 54 65 45Z",
  Forearms: "M77 82Q84 79 86 88Q87 99 84 109L80 109Q76 95 77 82Z",
};
const upperArm = "M72 60Q79 57 81 64Q82 74 78 80Q73 79 71 71Z";
// Right half of each figure, centred on x = 50. The left half is mirrored.
const front: [string, string][] = [
  ["Neck", "M50.5 26H55L56 34H50.5Z"], ["Trapezius", "M57 31L67 36.5L57 38Z"], ["Shoulders", both.Shoulders],
  ["Chest", "M51 40H63Q69 47 69 54Q61 61 51 57Z"], ["Biceps", upperArm], ["Forearms", both.Forearms],
  ["Core", "M51 60L61 62V71H51Z"], ["Core", "M51 73H61V82H51Z"], ["Core", "M51 84H61L59 96L51 101Z"], ["Core", "M63 62L69 58Q67 74 69 90L63 95Z"],
  ["Adductors", "M51 104L58 99Q59 116 54 130L51 122Z"], ["Quadriceps", "M61 98L69.5 93Q74 112 67 145Q61 149 56 143Q62 122 61 98Z"],
  ["Tibialis", "M57 153Q66 150 67 163Q66 182 62 196H58Q55 174 57 153Z"],
];
const back: [string, string][] = [
  ["Neck", "M50.5 25H55L55.5 30H50.5Z"], ["Trapezius", "M51 32L56 32L66 37L60 45L51 68Z"], ["Shoulders", both.Shoulders],
  ["Triceps", upperArm], ["Forearms", both.Forearms], ["Back", "M62 46L69.5 55Q70 70 64 81L52 74V70Z"],
  ["Lower Back", "M51 77L63 83L64 92L51 96Z"], ["Glutes", "M51 98L66 93Q74 105 69 115Q60 122 51 116Z"],
  ["Hamstrings", "M53 121Q62 122 70 117Q71 134 66 148H56Q52 134 53 121Z"], ["Calves", "M56 153Q66 149 68 164Q67 178 62 189H58Q54 170 56 153Z"],
];

/** A square close-up of the side and area where a muscle sits. */
export function closeUp(muscle: string | undefined) {
  const shape = front.find(([m]) => m === muscle) ?? back.find(([m]) => m === muscle);
  if (!shape) return "10 4 80 80";
  const x = front.includes(shape) ? 15 : 105;
  const y = ["Calves", "Tibialis"].includes(shape[0]) ? 132 : ["Quadriceps", "Hamstrings", "Glutes", "Adductors"].includes(shape[0]) ? 88 : 26;
  return `${x} ${y} 70 70`;
}

/** Front and back figures. Each muscle's level (0-1) sets how strongly it is lit. */
export function BodyMap({ levels, className, view = "8 0 174 208" }: { levels: Record<string, number>; className?: string; view?: string }) {
  const lit = Object.entries(levels).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).map(([m]) => m);
  const fill = (m: string) => {
    const v = levels[m] ?? 0;
    return v > 0 ? `color-mix(in oklab, var(--mark) ${Math.round(30 + v * 70)}%, var(--body))` : "var(--body)";
  };
  const half = (shapes: [string, string][]) => (
    <>
      {shapes.map(([m, d], i) => <path key={i} d={d} fill={fill(m)} className={levels[m] ? "lit" : undefined} />)}
      <ellipse cx={83} cy={115} rx={3.2} ry={5} fill="var(--body)" /><ellipse cx={61} cy={201} rx={4.5} ry={3.2} fill="var(--body)" />
    </>
  );
  const figure = (shapes: [string, string][], x: number) => (
    <g transform={`translate(${x} 0)`} strokeLinejoin="round">
      <ellipse cx={50} cy={14} rx={8.5} ry={10.5} fill="var(--body)" />
      {half(shapes)}<g transform="matrix(-1 0 0 1 100 0)">{half(shapes)}</g>
    </g>
  );
  return (
    <svg viewBox={view} className={className} role="img" aria-label={lit.length ? `Muscles worked: ${lit.join(", ")}` : "No muscles worked yet"}>
      {figure(front, 0)}{figure(back, 90)}
    </svg>
  );
}
