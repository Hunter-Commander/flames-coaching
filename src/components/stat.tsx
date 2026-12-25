/** A reading with its numbers large and its units small, such as "2 h 12 min". */
export function Stat({ children, className = "text-3xl" }: { children: string; className?: string }) {
  return <strong className={`figure ${className}`}>{children.split(/([\d.,]+)/).map((part, i) => (i % 2 ? part : part && <span key={i} className="font-sans text-[0.42em] font-medium text-muted">{part}</span>))}</strong>;
}
