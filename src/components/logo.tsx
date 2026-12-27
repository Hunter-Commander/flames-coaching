import { APP_NAME, COACH_NAME } from "@/lib/brand";

export function Flame({ className }: { className?: string }) {
  return (
    <svg viewBox="5 1 22 30" className={className} aria-hidden="true">
      <path fill="#f27a32" d="M18 1.5C19 8 27 11.5 27 20.5C27 26.5 22.3 30.5 16 30.5C9.7 30.5 5 26.5 5 20.5C5 15.5 8 13 9 8.5C11.3 9.8 12.5 11.8 12.7 14.2C16 11.5 18.2 7 18 1.5Z" />
      <path fill="var(--bg)" d="M16.7 16C17 19.5 21 20.8 21 25C21 28.3 18.7 30.5 16 30.5C13.3 30.5 11 28.3 11 25.2C11 22.8 12.3 21.5 12.9 19.8C13.9 20.3 14.400 21 14.600 21.9C16 20.5 16.9 18.5 16.7 16Z" />
    </svg>
  );
}

/** The flame with the app's name in two lines, so it stays short beside the buttons in a phone's header. */
export function Logo({ coach }: { coach?: boolean }) {
  const [first, second] = (coach ? COACH_NAME : APP_NAME).split(" ");
  return <span className="inline-flex items-center gap-2"><Flame className="logo-flame h-8 shrink-0" /><span className="poster text-xl !leading-[0.86]"><span className="block">{first} </span><span className="block">{second}</span></span></span>;
}
