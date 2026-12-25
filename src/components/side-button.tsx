/*
 * From Uiverse.io by xopc333 - https://uiverse.io/xopc333/modern-stingray-68
 * MIT License, Copyright (c) xopc333, xopc333, xopc333
 */
import Link from "next/link";

const Arrow = () => (
  <span className="side-button-elem">
    <svg viewBox="0 0 46 40" aria-hidden>
      <path d="M46 20.038c0-.7-.3-1.5-.8-2.1l-16-17c-1.1-1-3.2-1.4-4.4-.3-1.2 1.1-1.2 3.3 0 4.4l11.3 11.9H3c-1.7 0-3 1.3-3 3s1.3 3 3 3h33.1l-11.3 11.9c-1 1-1.2 3.3 0 4.4 1.2 1.1 3.3.8 4.4-.3l16-17c.5-.5.8-1.1.8-1.9z" />
    </svg>
  </span>
);

/** A round arrow that steps to the day or week on one side. Styles are in globals.css. */
export function SideButton({ href, label, side, scroll }: { href: string; label: string; side: "left" | "right"; scroll?: boolean }) {
  return (
    <Link href={href} scroll={scroll} aria-label={label} className={`side-button ${side === "right" ? "side-button-right" : ""}`}>
      <span className="side-button-box"><Arrow /><Arrow /></span>
    </Link>
  );
}
