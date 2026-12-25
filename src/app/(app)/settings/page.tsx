import { AccountForms, SignOut } from "@/components/account";
import { Avatar } from "@/components/avatar";
import { Credit } from "@/components/credit";
import { Submit } from "@/components/submit";
import { setUnit } from "@/lib/actions";
import { requireUser } from "@/lib/auth";

export const metadata = { title: "Settings" };

export default async function Settings() {
  const user = await requireUser();
  return (
    <>
      <h1>Settings</h1>
      <section aria-label="Account" className="panel flex flex-wrap items-center gap-4 p-5">
        <Avatar name={user.name} className="size-14 text-xl" />
        <div className="min-w-0 flex-1 basis-48"><h2 className="break-words">{user.name}</h2><p className="break-words text-muted">{user.email}</p></div>
        <SignOut />
      </section>
      <section className="panel flex flex-wrap items-center justify-between gap-4 p-5">
        <div><h2 className="!text-lg">Weights</h2><p className="text-sm text-muted">Past workouts are converted too.</p></div>
        <div className="flex w-full max-w-sm rounded-full bg-bg/60 p-1 sm:w-80">
          {(["kg", "lb"] as const).map((u) => (
            <form key={u} className="flex-1" action={setUnit.bind(null, u)}>
              <Submit className={`btn-text !min-h-11 w-full !rounded-full ${user.unit === u ? "bg-pill !text-ink" : ""}`}>
                {u === "kg" ? "Kilograms" : "Pounds"}{user.unit === u && <span className="sr-only"> (selected)</span>}
              </Submit>
            </form>
          ))}
        </div>
      </section>
      <AccountForms />
      <Credit />
    </>
  );
}
