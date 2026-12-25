"use client";
import { useEffect } from "react";
// Plays an icon's movement when the control around it is touched, or when a mouse enters it.
export function IconMotion() {
  useEffect(() => {
    const play = (e: PointerEvent) => {
      if (e.type === "pointerover" && e.pointerType !== "mouse") return;
      const control = (e.target as Element).closest?.("a, button, summary, label");
      if (!control || (e.type === "pointerover" && control.contains(e.relatedTarget as Node | null))) return;
      for (const icon of control.querySelectorAll<SVGElement>("svg[data-icon]:not([data-moving])")) {
        icon.dataset.moving = "";
        setTimeout(() => delete icon.dataset.moving, 1000);
      }
    };
    document.addEventListener("pointerdown", play);
    document.addEventListener("pointerover", play);
    return () => { document.removeEventListener("pointerdown", play); document.removeEventListener("pointerover", play); };
  }, []);
  return null;
}
