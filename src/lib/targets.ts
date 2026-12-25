import { z } from "zod";
const grams = z.number().min(0).max(2000);
/** The same limits whether someone sets their own targets or a coach does. */
export const targetsInput = z.object({ kcal: z.number().min(800).max(10000), protein: grams, carbs: grams, fat: grams });
export const TARGETS_ERROR = "Check the numbers. Calories need to be between 800 and 10,000.";
