const paths = {
  friends: "M9 5a3.5 3.5 0 100 7 3.5 3.5 0 000-7M2.5 20c0-3.6 2.9-5.5 6.5-5.5s6.5 1.9 6.5 5.5M16 5.3a3.5 3.5 0 010 6.4M18 14.8c2.2.7 3.5 2.4 3.5 5.2",
  heart: "M12 20S3.5 15 3.5 9.2A4.6 4.6 0 0112 6.8a4.6 4.6 0 018.5 2.4C20.5 15 12 20 12 20z",
  comment: "M4 5h16v11h-8l-5 4v-4H4z", share: "M12 15V4M8 7.5L12 4l4 3.5M6 11H5v9h14v-9h-1",
  food: "M7 3v7a2.5 2.5 0 005 0V3M9.5 3v18M17 21v-8M17 13c-2 0-3-2-3-5s1.2-5 3-5z",
  barcode: "M4 6v12M7.5 6v12M10.5 6v12M14 6v12M17 6v12M20 6v12",
  chart: "M5 20V11M12 20V4M19 20v-6", program: "M4 5h16v15H4zM4 10h16M9 3v4M15 3v4", swap: "M5 9h13l-4-4M19 15H6l4 4", note: "M5 4h14v11l-5 5H5zM14 20v-5h5M9 9h6M9 13h3",
  clock: "M12 8v4.5l2.5 1.5M12 4a8.5 8.5 0 100 17 8.5 8.5 0 000-17M9 2h6", more: "M12 5.5v.01M12 12v.01M12 18.5v.01", plate: "M12 3a9 9 0 100 18 9 9 0 000-18M12 9a3 3 0 100 6 3 3 0 000-6",
  trash: "M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13", edit: "M4 20l1-4L16 5l3 3L8 19z",
  today: "M4 11l8-7 8 7v9h-5v-6H9v6H4z", plans: "M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01",
  exercises: "M7 6v12M17 6v12M4 9v6M20 9v6M7 12h10", history: "M12 7v5l3 2M12 3a9 9 0 100 18 9 9 0 000-18",
  plus: "M12 5v14M5 12h14", minus: "M5 12h14", check: "M5 12.5l4.5 4.5L19 7.5", back: "M15 5l-7 7 7 7", next: "M9 5l7 7-7 7",
  play: "M8 5.5v13l10.5-6.5z", up: "M12 19V6M6 12l6-6 6 6", down: "M12 5v13M6 12l6 6 6-6", close: "M6 6l12 12M18 6L6 18",
  trophy: "M8 4h8v5a4 4 0 01-8 0zM8 5H5a3 3 0 003 5M16 5h3a3 3 0 01-3 5M12 13v4M8.5 20h7M12 17v3", search: "M11 5a6 6 0 100 12 6 6 0 000-12M15.5 15.5L20 20",
};
export type IconName = keyof typeof paths;
export function Icon({ name, className = "size-6", weight = 2, filled }: { name: IconName; className?: string; weight?: number; filled?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className={`shrink-0 ${className}`} fill={filled || name === "play" ? "currentColor" : "none"} stroke="currentColor" strokeWidth={weight}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={paths[name]} /></svg>
  );
}
