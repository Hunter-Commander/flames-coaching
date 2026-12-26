// Same functions as src/lib/intake-queries.ts, reading what was typed in the preview.
import { state } from "./store";
export const getIntake = async (_: string) => ({ asked: !!state.intake, details: state.intake?.details ?? null });
