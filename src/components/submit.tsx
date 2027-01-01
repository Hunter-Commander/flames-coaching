"use client";
import { useRef } from "react";
import { useFormStatus } from "react-dom";

/** A form's submit button. With `confirm`, it asks in a sheet first. */
export function Submit({ children, className = "btn-primary", confirm }: {
  children: React.ReactNode; className?: string; confirm?: { title: string; text: string; action: string };
}) {
  const { pending } = useFormStatus();
  const sheet = useRef<HTMLDialogElement>(null);
  if (!confirm) return <button className={className} disabled={pending}>{children}</button>;
  return (
    <>
      <button type="button" className={className} disabled={pending} onClick={() => sheet.current?.showModal()}>{children}</button>
      <ConfirmSheet ref={sheet} {...confirm} button={<button className={`${className.includes("danger") ? "btn-danger" : "btn-primary"} w-full`} disabled={pending}>{confirm.action}</button>} />
    </>
  );
}

export function ConfirmSheet({ ref, title, text, button }: {
  ref: React.RefObject<HTMLDialogElement | null>; title: string; text: string; button: React.ReactNode;
}) {
  return (
    <dialog ref={ref} className="sheet float" aria-label={title} onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }}>
      <div className="flex flex-col gap-pair p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
        <h2>{title}</h2>
        <p className="mb-3 text-muted">{text}</p>
        {button}
        <button type="button" className="btn-quiet w-full" onClick={() => ref.current?.close()}>Cancel</button>
      </div>
    </dialog>
  );
}
