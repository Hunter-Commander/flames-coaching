"use client";
import { useEffect, useRef } from "react";
import { Icon } from "./icon";

/** A panel from the bottom of the screen that opens as soon as it's rendered. */
export function Sheet({ title, onClose, children, full }: { title: string; onClose: () => void; children: React.ReactNode; full?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return (
    <dialog ref={ref} aria-label={title} onClose={(e) => { if (e.target === ref.current) onClose(); }} onClick={(e) => { if (e.target === ref.current) onClose(); }}
      className={full ? "m-0 h-dvh max-h-none w-full max-w-none float text-ink sm:m-auto sm:h-[85dvh] sm:max-w-lg sm:rounded-3xl" : "sheet float"}>
      <div className={`flex flex-col p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] ${full ? "h-full pt-[calc(0.5rem+env(safe-area-inset-top))]" : ""}`}>
        <div className="flex items-center justify-between gap-3 pl-1"><h2>{title}</h2><button className="-mr-2 grid size-11 shrink-0 place-items-center rounded-full text-muted hover:bg-raised" aria-label="Close" onClick={onClose}><Icon name="close" className="size-5" /></button></div>
        {children}
      </div>
    </dialog>
  );
}
