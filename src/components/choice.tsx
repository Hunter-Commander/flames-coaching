import { Icon } from "./icon";

/** A large radio button or, with `many`, a checkbox. */
export function Choice({ name, on, pick, title, detail, many }: { name: string; on: boolean; pick: () => void; title: string; detail?: string; many?: boolean }) {
  return (
    <label className="glass flex min-h-16 cursor-pointer items-center gap-4 rounded-2xl px-5 py-3 transition hover:brightness-125 has-checked:bg-none has-checked:bg-ink has-checked:text-bg has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink">
      <input type={many ? "checkbox" : "radio"} name={name} checked={on} onChange={pick} className="sr-only" />
      <span className="min-w-0 flex-1"><span className="block font-semibold">{title}</span>{detail && <span className={`block text-sm ${on ? "" : "text-muted"}`}>{detail}</span>}</span>
      <span aria-hidden className={`grid size-5 shrink-0 place-items-center border-2 ${many ? "rounded-md" : "rounded-full"} ${on ? many ? "border-bg bg-bg text-ink" : "border-bg bg-bg shadow-[inset_0_0_0_3px_var(--ink)]" : "border-muted"}`}>{many && on && <Icon name="check" className="size-3.5" weight={4} />}</span>
    </label>
  );
}
