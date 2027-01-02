// Same functions as src/lib/photo-actions.ts, writing the sample data.
import type { Result } from "@/lib/coaching";
import { refresh } from "./navigation";
import { persist, state } from "./store";
export async function savePhoto(image: string | null): Promise<Result> { state.user = { ...state.user, image }; persist(); refresh(); return { ok: true }; }
export const takeGooglePhoto = async (): Promise<Result> => ({ ok: false, error: "There's no Google account in this preview." });
