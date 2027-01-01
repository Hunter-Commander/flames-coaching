/** What the coach has to sort out, or "busy" when trying again later is enough. */
export type NotionProblem = "token" | "page" | "rights" | "busy" | "some";
export const notionProblems: Record<NotionProblem, string> = {
  token: "Notion no longer accepts your token. Disconnect, then connect again with a new one.",
  page: "Notion can't open the page your clients go in. If you deleted it, restore it from the trash in Notion. If not, open it there, choose the ••• menu, then Connections, and add your connection again.",
  rights: "Your connection isn't allowed to change pages. In Notion's connection settings, turn on reading, updating and inserting content.",
  busy: "Notion didn't answer. The rest is copied automatically within a few hours, or tap Copy now.",
  some: "Notion refused one or more pages. Everything else was copied. Tap Copy now to try again.",
};
