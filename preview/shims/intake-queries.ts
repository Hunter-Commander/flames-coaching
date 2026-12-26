// Same functions as src/lib/intake-queries.ts, reading what was typed in the preview.
import type { Eating } from "@/lib/diet";
import { state } from "./store";
export const getIntake = async (_: string) => ({ asked: !!state.intake, details: state.intake?.details ?? null });
export const getEating = async (_: string): Promise<Eating | null> => state.eating ?? null;
