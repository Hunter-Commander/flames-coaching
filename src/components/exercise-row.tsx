import Link from "next/link";
import type { ExerciseSummary } from "@/lib/exercises";
import { Icon } from "./icon";
import { Thumb } from "./thumb";

/** One line of the library. Sits in a `panel grid sm:grid-cols-2` list. */
export function ExerciseRow({ exercise: e }: { exercise: ExerciseSummary }) {
  return (
    <li className="-mb-px border-b border-line">
      <Link href={`/exercises/${e.slug}`} prefetch={false} className="flex h-full items-center gap-4 px-edge py-3 transition hover:bg-raised">
        <Thumb exercise={e} className="size-14" />
        <span className="min-w-0 flex-1"><span className="block font-semibold leading-snug">{e.name}</span>
          <span className="text-sm text-muted">{[...e.muscles, ...e.equipment].join(", ")}</span></span>
        <Icon name="next" className="size-4 shrink-0 text-muted" />
      </Link>
    </li>
  );
}
