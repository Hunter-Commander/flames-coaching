import { redirect } from "next/navigation";
import { requireCoach } from "~/lib/queries";

/** Sends people to their clients, to finishing their set-up, or to signing in. */
export default async function Home() {
  await requireCoach();
  redirect("/clients");
}
