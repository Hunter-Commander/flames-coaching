/*
 * Icons from Lucide Animated (https://lucide-animated.com, MIT, Copyright (c) 2024-2026 pqoqubbw) and, for the shapes that
 * set doesn't have, from Lucide (https://lucide.dev, ISC, Copyright (c) 2026 Lucide Icons and Contributors).
 * Full licences: licenses/lucide-animated.txt and licenses/lucide.txt.
 *
 * Changed here: the movements are CSS (see "Icons" in globals.css) and play when the button or link around an icon is
 * touched or hovered (see icon-motion.tsx), so they need no animation package.
 */
import type { ReactNode } from "react";
const draw = (d: string, n = 0) => <path className={`i-draw i-n${n}`} pathLength={1} d={d} />;
const icons = {
  // Lucide Animated
  coach: <><path d="M2 21a8 8 0 0 1 13.292-6" /><circle cx="10" cy="8" r="5" />{draw("m16 19 2 2 4-4")}</>,
  heart: <path className="i-beat" d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />,
  comment: <path className="i-wag" d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" />,
  share: <><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path className="i-up" d="m17 8-5-5-5 5M12 3v12" /></>,
  chart: <><path d="M3 3v16a2 2 0 0 0 2 2h16" />{draw("M8 17v-3")}{draw("M13 17V9", 1)}{draw("M18 17V5", 2)}</>,
  program: (
    <>
      <path d="M8 2v4M16 2v4M3 10h18" /><rect width="18" height="18" x="3" y="4" rx="2" />
      {[8, 12, 16, 8, 12, 16].map((x, i) => <circle key={i} className={`i-blink i-n${i}`} cx={x} cy={i < 3 ? 14 : 18} r="1" fill="currentColor" stroke="none" />)}
    </>
  ),
  note: (
    <>
      <path d="m18 5-2.414-2.414A2 2 0 0 0 14.172 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2" /><path d="M8 18h1" />
      <path className="i-write" d="M21.378 12.626a1 1 0 0 0-3.004-3.004l-4.01 4.012a2 2 0 0 0-.506.854l-.837 2.87a.5.5 0 0 0 .62.62l2.87-.837a2 2 0 0 0 .854-.506z" />
    </>
  ),
  edit: (
    <>
      <path d="M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
      <path className="i-write" d="M18.375 2.625a1 1 0 0 1 3 3l-9.013 9.014a2 2 0 0 1-.853.505l-2.873.84a.5.5 0 0 1-.62-.62l.84-2.873a2 2 0 0 1 .506-.852z" />
    </>
  ),
  bell: <><path d="M10.268 21a2 2 0 0 0 3.464 0" /><path className="i-wag" d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326" /></>,
  clock: <><path d="M10 2h4" /><circle cx="12" cy="14" r="8" /><path className="i-turn" style={{ transformOrigin: "12px 14px" }} d="m12 14 3-3" /></>,
  trash: <><path className="i-lid" d="M3 6h18M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" /><path d="M19 8v12c0 1-1 2-2 2H7c-1 0-2-1-2-2V8M10 11v6M14 11v6" /></>,
  today: <><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />{draw("M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8")}</>,
  history: <><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8M3 3v5h5" /><path className="i-turn i-back" style={{ transformOrigin: "12px 12px" }} d="M12 7v5l4 2" /></>,
  plus: <path className="i-half" d="M5 12h14M12 5v14" />,
  check: draw("M4 12 9 17L20 6"),
  back: <path className="i-left" d="m15 18-6-6 6-6" />,
  next: <path className="i-right" d="m9 18 6-6-6-6" />,
  play: <path className="i-play" d="M6 3 20 12 6 21z" />,
  up: <path className="i-up" d="m5 12 7-7 7 7M12 19V5" />,
  down: <path className="i-down" d="m19 12-7 7-7-7M12 5v14" />,
  close: <>{draw("M18 6 6 18")}{draw("m6 6 12 12", 2)}</>,
  search: <g className="i-look"><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></g>,
  // Lucide, with movements in the same manner
  food: <><path className="i-up" d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2M7 2v20" /><path className="i-down" d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2zm0 0v7" /></>,
  barcode: <>{[3, 8, 12, 17, 21].map((x, i) => <path key={x} className={`i-blink i-n${i}`} d={`M${x} 5v14`} />)}</>,
  exercises: (
    <g className="i-wag">
      <path d="M17.596 12.768a2 2 0 1 0 2.829-2.829l-1.768-1.767a2 2 0 0 0 2.828-2.829l-2.828-2.828a2 2 0 0 0-2.829 2.828l-1.767-1.768a2 2 0 1 0-2.829 2.829z" />
      <path d="m2.5 21.5 1.4-1.4M20.1 3.9l1.4-1.4M9.6 14.4l4.8-4.8" />
      <path d="M5.343 21.485a2 2 0 1 0 2.829-2.828l1.767 1.768a2 2 0 1 0 2.829-2.829l-6.364-6.364a2 2 0 1 0-2.829 2.829l1.768 1.767a2 2 0 0 0-2.828 2.829z" />
    </g>
  ),
  trophy: (
    <g className="i-wag">
      <path d="M10 14.66V17a1 1 0 0 1-1 1 2 2 0 0 0-2 2v2M14 14.66V17a1 1 0 0 0 1 1 2 2 0 0 1 2 2v2M4 22h16" />
      <path d="M17.916 10H19.5A2.5 2.5 0 0 0 22 7.5V5a1 1 0 0 0-1-1h-3M6.084 10H4.5A2.5 2.5 0 0 1 2 7.5V5a1 1 0 0 1 1-1h3" />
      <path d="M6 9a6 6 0 0 0 12 0V3a1 1 0 0 0-1-1H7a1 1 0 0 0-1 1z" />
    </g>
  ),
  swap: <><path className="i-left" d="M8 3 4 7l4 4M4 7h16" /><path className="i-right" d="m16 21 4-4-4-4M20 17H4" /></>,
  minus: draw("M5 12h14"),
  link: <path className="i-half" d="M9 17H7A5 5 0 0 1 7 7h2M15 7h2a5 5 0 1 1 0 10h-2M8 12h8" />,
  hide: draw("m6 9 6 6 6-6"),
  erase: <><path d="M10 5a2 2 0 0 0-1.344.519l-6.328 5.74a1 1 0 0 0 0 1.481l6.328 5.741A2 2 0 0 0 10 19h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2z" />{draw("m12 9 6 6")}{draw("m18 9-6 6", 2)}</>,
  more: <>{[5, 12, 19].map((y, i) => <circle key={y} className={`i-blink i-n${i}`} cx="12" cy={y} r="1" fill="currentColor" />)}</>,
} satisfies Record<string, ReactNode>;
export type IconName = keyof typeof icons;
export function Icon({ name, className = "size-6", weight = 2, filled }: { name: IconName; className?: string; weight?: number; filled?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" data-icon={name} className={`shrink-0 overflow-visible ${className}`} fill={filled || name === "play" ? "currentColor" : "none"} stroke="currentColor" strokeWidth={weight}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden>{icons[name]}</svg>
  );
}
