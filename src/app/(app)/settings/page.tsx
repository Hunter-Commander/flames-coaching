import { AccountForms, SignOut } from "@/components/account";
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
      <section className="flex flex-col gap-3">
        <h2>Weights</h2>
        <div className="flex max-w-sm rounded-full bg-surface p-1">
          {(["kg", "lb"] as const).map((u) => (
            <form key={u} className="flex-1" action={setUnit.bind(null, u)}>
              <Submit className={`w-full !rounded-full ${user.unit === u ? "btn-light" : "btn-text"}`}>
                {u === "kg" ? "Kilograms" : "Pounds"}{user.unit === u && <span className="sr-only"> (selected)</span>}
              </Submit>
            </form>
          ))}
        </div>
        <p className="text-muted">Past workouts are converted too.</p>
      </section>
      <section className="flex flex-col items-start gap-3">
        <h2>Account</h2>
        <p>{user.name}, <span className="text-muted">{user.email}</span></p>
        <SignOut />
      </section>
      <AccountForms />
      <Credit />
    </>
  );
}
