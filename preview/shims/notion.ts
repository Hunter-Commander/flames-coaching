// A preview has no server, so nothing can be connected here.
import type { NotionStatus } from "../../src/lib/notion";
export const getNotion = async (_: string): Promise<NotionStatus | null> => null;
export const updateNotion = (_: string) => {}, updateNotionOf = updateNotion;
export const getNotionUrl = async (_: string, __: string): Promise<string | null> => null;
