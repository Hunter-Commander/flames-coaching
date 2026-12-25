import { z } from "zod";
import { isDay } from "./food";
import { MAX_WEEKS } from "./schedule";

/** Planned weekdays, for this many weeks from a start day. */
export const scheduleInput = z.object({
  days: z.array(z.number().int().min(1).max(7)).min(1).max(7).transform((d) => [...new Set(d)].sort()),
  weeks: z.number().int().min(1).max(MAX_WEEKS),
  startsOn: z.string().refine((d) => isDay(d) && Math.abs(Date.parse(d) - Date.now()) < 400 * 864e5),
}).nullable();
