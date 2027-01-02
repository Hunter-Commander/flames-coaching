"use server";
import { revalidatePath } from "next/cache";
import { requireUser } from "./auth";
import type { Result } from "./coaching";
import { keepPhoto, takeGoogle, typeOf } from "./photo";

const START = "data:image/jpeg;base64,";
/** Null removes it. */
export async function savePhoto(photo: string | null): Promise<Result> {
  const user = await requireUser(), data = typeof photo === "string" && photo.startsWith(START) && photo.length < 300_000 ? Buffer.from(photo.slice(START.length), "base64") : null;
  if (photo !== null && (!data || typeOf(data) !== "image/jpeg")) return { ok: false, error: "That photo didn't work. Try another one." };
  await keepPhoto(user.id, data && { data, type: "image/jpeg" });
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function takeGooglePhoto(): Promise<Result> {
  const user = await requireUser();
  if (!(await takeGoogle(user.id).catch(() => false))) return { ok: false, error: "Couldn't get your photo from Google. Try again later, or add one yourself." };
  revalidatePath("/", "layout");
  return { ok: true };
}
