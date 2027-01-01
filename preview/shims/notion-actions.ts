// Same functions as coach/lib/notion-actions.ts. A preview can't reach Notion.
import type { Result } from "@/lib/coaching";
const no = async (..._: unknown[]) => ({ ok: false as const, error: "Notion can be connected in the real app, not in this preview." });
export const connectNotion = (_: string): Promise<Result> => no();
export const findNotionPages = no;
export const pickNotionPage = no;
export const disconnectNotion = no;
export const setNotionOption = (_: "log" | "weekly", __: boolean): Promise<Result> => no();
export const copyToNotion = async (_: boolean) => ({ left: 0, problem: null });
