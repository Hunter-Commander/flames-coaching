import { setUnit } from "@/lib/actions";
import type { Unit } from "@/lib/units";
import { SignOut } from "./account";
import { Avatar } from "./avatar";
import { PhotoButtons } from "./photo-buttons";
import { Submit } from "./submit";

/** Shared by the settings of the app and of the coach app. */
export function SettingsTop({ user, googlePhoto }: { user: { name: string; email: string; image?: string | null; unit: Unit }; googlePhoto: boolean }) {
  return (
    <>
      <section aria-label="Account" className="panel flex flex-col gap-5 p-edge">
        <div className="flex items-center gap-4"><Avatar name={user.name} image={user.image} className="size-20 bg-raised text-3xl" />
        <div className="min-w-0 flex-1"><h2 className="break-words">{user.name}</h2><p className="break-words text-muted">{user.email}</p></div></div>
        <PhotoButtons has={!!user.image} google={googlePhoto} />
        <div className="border-t border-line pt-5"><SignOut /></div>
      </section>
      <section className="panel flex flex-wrap items-center justify-between gap-4 p-edge">
        <div><h2>Weights</h2><p className="text-sm text-muted">Past workouts are converted too.</p></div>
        <div className="flex w-full max-w-sm well rounded-full p-1.5 sm:w-80">
          {(["kg", "lb"] as const).map((u) => (
            <form key={u} className="flex-1" action={setUnit.bind(null, u)}>
              <Submit className={`btn-text !min-h-11 w-full !rounded-full ${user.unit === u ? "pill !text-ink" : ""}`}>
                {u === "kg" ? "Kilograms" : "Pounds"}{user.unit === u && <span className="sr-only"> (selected)</span>}
              </Submit>
            </form>
          ))}
        </div>
      </section>
    </>
  );
}
