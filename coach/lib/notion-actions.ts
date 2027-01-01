"use server";
import { and, eq, isNotNull, ne, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import type { Result } from "@/lib/coaching";
import { db } from "@/lib/db";
import { findPage, lockSecret, NotionError, sharedPages, syncNotion, whoIs } from "@/lib/notion";
import { pageIdFrom } from "@/lib/notion-pages";
import { notionProblems, type NotionProblem } from "@/lib/notion-problems";
import { getTimeZone } from "@/lib/queries";
import { notionLink, notionPage } from "@/lib/schema";
import { requireCoach } from "./queries";

const fail = (error: string): { ok: false; error: string } => ({ ok: false, error });
const refresh = () => revalidatePath("/", "layout");
const explain = (e: unknown) => {
  if (!(e instanceof NotionError)) throw e;
  return fail(e.why === "token" ? "Notion doesn't accept this token. Copy it again, all of it." : e.why === "rights" ? notionProblems.rights : "Notion didn't answer. Try again in a minute.");
};
const linkOf = async (userId: string) => (await db.select().from(notionLink).where(eq(notionLink.userId, userId)))[0];

/** Keeps the token, encrypted, once Notion has accepted it. */
export async function connectNotion(pasted: string): Promise<Result> {
  const { user } = await requireCoach(), token = String(pasted).trim();
  if (!/^[\w-]{20,300}$/.test(token)) return fail("That doesn't look like a Notion token. It starts with ntn_ and has no spaces.");
  try {
    const me = await whoIs(token);
    if (me === "person") return fail("That's a personal token. Make a connection as described above, and paste the token of that one.");
    const values = { secret: lockSecret(token), ...me, timeZone: await getTimeZone(), rootId: null, rootUrl: null, rootTitle: null, problem: null, lockedUntil: null, syncedAt: null };
    await db.insert(notionLink).values({ userId: user.id, ...values }).onConflictDoUpdate({ target: notionLink.userId, set: values });
  } catch (e) { return explain(e); }
  refresh();
  return { ok: true };
}

export async function findNotionPages(): Promise<{ ok: true; pages: { id: string; title: string }[] } | { ok: false; error: string }> {
  const { user } = await requireCoach(), link = await linkOf(user.id);
  if (!link) return fail("Connect Notion first.");
  try { return { ok: true, pages: await sharedPages(link.secret) }; } catch (e) { return explain(e); }
}

/** `page` is an id from the list, or a link the coach pasted. */
export async function pickNotionPage(page: string): Promise<Result> {
  const { user } = await requireCoach(), link = await linkOf(user.id), id = pageIdFrom(String(page).slice(0, 2000));
  if (!link) return fail("Connect Notion first.");
  if (!id) return fail("That isn't a link to a Notion page. In Notion, open the page and choose Share, then Copy link.");
  try {
    const found = await findPage(link.secret, id);
    if (!found) return fail("Your connection can't open this page yet. In Notion, open the page, choose the ••• menu, then Connections, and add your connection.");
    await db.update(notionLink).set({ ...found, problem: null }).where(eq(notionLink.userId, user.id));
  } catch (e) { return explain(e); }
  refresh();
  return { ok: true };
}

/** Copies as much as fits in one go. The settings page calls it again while `left` isn't 0. `check` also brings back pages deleted in Notion. */
export async function copyToNotion(check: boolean): Promise<{ left: number; problem: NotionProblem | null }> {
  const { user } = await requireCoach();
  if (check === true) await db.update(notionPage).set({ check: true }).where(and(eq(notionPage.userId, user.id), eq(notionPage.ended, false), ne(notionPage.what, "session"), isNotNull(notionPage.pageId)));
  const done = await syncNotion(user.id, 20000);
  refresh();
  return done ?? { left: 0, problem: null };
}

/** Turning one off leaves what's already in Notion, except the summaries, which are part of the client's page. */
export async function setNotionOption(what: "log" | "weekly", on: boolean): Promise<Result> {
  const { user } = await requireCoach();
  await db.update(notionLink).set(what === "log" ? { logFrom: on === true ? sql`now() - interval '30 days'` : null } : { weekly: on === true }).where(eq(notionLink.userId, user.id));
  refresh();
  return { ok: true };
}

/** The pages stay in the coach's Notion, and so does our note of which is which, in case they connect again. */
export async function disconnectNotion(): Promise<Result> {
  const { user } = await requireCoach();
  await db.delete(notionLink).where(eq(notionLink.userId, user.id));
  refresh();
  return { ok: true };
}
