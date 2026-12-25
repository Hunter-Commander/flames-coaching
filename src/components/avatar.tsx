export const initialOf = (name: string) => [...name.trim()][0] ?? "?";
/** A person's initial. Always shown beside their name, so it's hidden from screen readers. */
export function Avatar({ name, className = "size-11" }: { name: string; className?: string }) {
  return <span aria-hidden className={`grid shrink-0 place-items-center rounded-full bg-raised font-semibold uppercase ${className}`}>{initialOf(name)}</span>;
}
