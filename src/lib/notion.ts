import "server-only";
import { createCipheriv, createDecipheriv, createHash, hkdfSync, randomBytes } from "node:crypto";
import { and, asc, eq, inArray, isNotNull, isNull, lt, or, sql } from "drizzle-orm";
import { after } from "next/server";
import { db } from "./db";
import { clientBlocks, endedBlock, titleOf, workoutBlocks, type Block } from "./notion-pages";
import type { NotionProblem } from "./notion-problems";
import { coaching, notionLink, notionPage, plan, planExercise, user } from "./schema";

/**
 * Copies a coach's clients and the workouts made for them to the coach's own Notion: one page per client, one page per workout inside it.
 * Every run compares what should be there with what was written last, so a failed run is made up for by the next one and nothing is written twice.
 * What the coach writes on a page is never touched: only blocks our connection made are replaced.
 */

/* ---------- The token ---------- */

const key = () => Buffer.from(hkdfSync("sha256", process.env.BETTER_AUTH_SECRET!, "", "notion", 32));
export function lockSecret(token: string) {
  const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", key(), iv), body = Buffer.concat([c.update(token, "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]).toString("base64");
}
function openSecret(stored: string) {
  try {
    const all = Buffer.from(stored, "base64"), d = createDecipheriv("aes-256-gcm", key(), all.subarray(0, 12));
    d.setAuthTag(all.subarray(12, 28));
    return Buffer.concat([d.update(all.subarray(28)), d.final()]).toString("utf8");
  } catch { throw new NotionError("token"); }
}

/* ---------- Requests ---------- */

/** "gone" is a page that was deleted, or that our connection can't open. "refused" is a request Notion won't take as it is. */
export class NotionError extends Error { constructor(public why: "token" | "rights" | "gone" | "refused" | "busy", detail = "") { super(`${why} ${detail}`); } }
const api = (!process.env.VERCEL && process.env.NOTION_API_URL) || "https://api.notion.com";
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
type Page = { id: string; url: string; in_trash?: boolean; parent?: { type: string; page_id?: string }; properties?: Record<string, { type?: string; title?: { plain_text: string }[] }> };
type Child = { id: string; type: string; created_by: { id: string }; child_page?: { title: string } };
type List<T> = { results: T[]; has_more: boolean; next_cursor: string | null };

export function notion(token: string, deadline: number) {
  return async function call<T>(method: "GET" | "POST" | "PATCH" | "DELETE", path: string, body?: unknown): Promise<T> {
    for (let tries = 0; ; tries++) {
      const again = async (ms: number) => { if (tries >= 4 || Date.now() + ms > deadline) throw new NotionError("busy"); await wait(ms); };
      const res = await fetch(`${api}/v1/${path}`, {
        method, cache: "no-store", signal: AbortSignal.timeout(15000), body: body ? JSON.stringify(body) : undefined,
        headers: { Authorization: `Bearer ${token}`, "Notion-Version": "2026-03-11", "Content-Type": "application/json" },
      }).catch(() => null);
      if (res?.ok) return res.json() as Promise<T>;
      const status = res?.status ?? 0;
      // Turned away before anything happened, so trying again is safe.
      if (status === 429 || status === 529) { await again(Math.max(1, Number(res!.headers.get("retry-after")) || 1) * 1000); continue; }
      if (status === 409) { await again(1000); continue; }
      // These may have gone through. Repeating them is only safe when that changes nothing.
      if (!status || status >= 500) { if (method === "POST" || path.endsWith("/children")) throw new NotionError("busy", `${status}`); await again(1000 * (tries + 1)); continue; }
      const { code = "", message = "" } = await res!.json().catch(() => ({})) as { code?: string; message?: string };
      throw new NotionError(status === 401 ? "token" : status === 403 ? "rights" : status === 404 || /archived|in trash/i.test(message) ? "gone" : "refused", `${status} ${code}`);
    }
  };
}
type Call = ReturnType<typeof notion>;
export const pageTitle = (p: Page) => Object.values(p.properties ?? {}).find((x) => x.title)?.title?.map((t) => t.plain_text).join("").trim() || "Untitled";
async function openPage(call: Call, id: string) {
  try { const p = await call<Page>("GET", `pages/${id}`); return p.in_trash ? null : p; } catch (e) { if (e instanceof NotionError && e.why === "gone") return null; throw e; }
}
async function childrenOf(call: Call, id: string) {
  const all: Child[] = [];
  for (let at: string | null = ""; at !== null;) {
    const page: List<Child> = await call("GET", `blocks/${id}/children?page_size=100${at && `&start_cursor=${at}`}`);
    all.push(...page.results);
    at = page.has_more ? page.next_cursor : null;
  }
  return all;
}

/** Who the token belongs to. Throws when Notion doesn't take it. "person" for a personal token: with that, our blocks couldn't be told from the coach's own. */
export async function whoIs(token: string) {
  const me = await notion(token, Date.now() + 12000)<{ id: string; type: string; bot?: { workspace_name?: string | null; owner?: { type: string } } }>("GET", "users/me");
  if (me.type !== "bot" || me.bot?.owner?.type === "user") return "person" as const;
  return { bot: me.id, workspace: me.bot?.workspace_name ?? null };
}
/** The pages shared with the connection, without the ones inside another of them. */
export async function sharedPages(secret: string) {
  const call = notion(openSecret(secret), Date.now() + 12000);
  const { results } = await call<List<Page>>("POST", "search", { filter: { property: "object", value: "page" }, page_size: 100, sort: { timestamp: "last_edited_time", direction: "descending" } });
  const ids = new Set(results.map((p) => p.id));
  return results.filter((p) => !p.in_trash && !ids.has(p.parent?.page_id ?? "")).slice(0, 20).map((p) => ({ id: p.id, title: pageTitle(p) }));
}
export async function findPage(secret: string, id: string) {
  const p = await openPage(notion(openSecret(secret), Date.now() + 12000), id);
  return p && { rootId: p.id, rootUrl: p.url, rootTitle: pageTitle(p) };
}

/* ---------- What should be there ---------- */

type Saved = typeof notionPage.$inferSelect;
type Want = { what: "client" | "workout"; clientId: string; sourceId: string | null; copyId: string | null; name: string; blocks: Block[]; hash: string };

async function wanted(coachId: string, timeZone: string): Promise<{ page: Want; workouts: Want[] }[]> {
  const clients = await db.select({ id: user.id, name: user.name, since: coaching.createdAt }).from(coaching).innerJoin(user, eq(user.id, coaching.clientId)).where(eq(coaching.coachId, coachId)).orderBy(asc(coaching.createdAt));
  if (!clients.length) return [];
  const ids = clients.map((c) => c.id);
  const plans = await db.query.plan.findMany({
    where: or(and(eq(plan.coachId, coachId), inArray(plan.userId, ids)), and(eq(plan.userId, coachId), inArray(plan.forClientId, ids))),
    with: { exercises: { orderBy: [asc(planExercise.position)] } }, orderBy: [asc(plan.createdAt)],
  });
  const seal = (w: Omit<Want, "hash">): Want => ({ ...w, hash: createHash("sha256").update(JSON.stringify([w.name, w.blocks])).digest("base64") });
  return clients.map((c) => {
    const copies = plans.filter((p) => p.userId === c.id && p.coachId === coachId), own = plans.filter((p) => p.userId === coachId && p.forClientId === c.id);
    const workout = (main: (typeof plans)[number], copy?: (typeof plans)[number]) => seal({
      what: "workout", clientId: c.id, sourceId: copy ? copy.sourceId : main.id, copyId: copy?.id ?? null, name: main.name,
      blocks: workoutBlocks({ name: main.name, exercises: main.exercises, sentAt: copy?.sentAt ?? null, note: copy?.coachNote ?? null, days: copy?.days, weeks: copy?.weeks, startsOn: copy?.startsOn }, c.name, timeZone),
    });
    return {
      page: seal({ what: "client", clientId: c.id, sourceId: null, copyId: null, name: c.name, blocks: clientBlocks(c.name, c.since, timeZone) }),
      workouts: [...own.map((p) => workout(p, copies.find((x) => x.sourceId === p.id))), ...copies.filter((x) => !own.some((p) => p.id === x.sourceId)).map((x) => workout(x, x))],
    };
  });
}
const same = (r: Saved, w: Want) => r.what === w.what && r.clientId === w.clientId && (w.what === "client" || (!!w.sourceId && r.sourceId === w.sourceId) || (!!w.copyId && r.copyId === w.copyId));
const upToDate = (r: Saved | undefined, w: Want, root: string) => !!r && !!r.pageId && !r.ended && !r.check && r.hash === w.hash && r.rootId === root;

/** How many pages still have to be written. Looks only at our own records. */
async function countLeft(link: typeof notionLink.$inferSelect) {
  const [want, rows] = await Promise.all([wanted(link.userId, link.timeZone), db.select().from(notionPage).where(eq(notionPage.userId, link.userId))]);
  const all = want.flatMap((c) => [c.page, ...c.workouts]);
  return all.filter((w) => !upToDate(rows.find((r) => same(r, w)), w, link.rootId!)).length + rows.filter((r) => !r.ended && r.rootId === link.rootId && !all.some((w) => same(r, w))).length;
}

/* ---------- Writing it ---------- */

async function writeAll(link: typeof notionLink.$inferSelect, deadline: number): Promise<NotionProblem | null> {
  const call = notion(openSecret(link.secret), deadline), root = link.rootId!, me = link.userId;
  const [want, rows] = await Promise.all([wanted(me, link.timeZone), db.select().from(notionPage).where(eq(notionPage.userId, me))]);
  const all = want.flatMap((c) => [c.page, ...c.workouts]), find = (w: Want) => rows.find((r) => same(r, w));
  const gone = rows.filter((r) => !r.ended && !all.some((w) => same(r, w)));
  let problem: NotionProblem | null = null;
  const save = async (row: Saved, set: Partial<Saved>) => { Object.assign(row, set); await db.update(notionPage).set(set).where(eq(notionPage.id, row.id)); };
  const late = () => { if (Date.now() > deadline) throw new NotionError("busy", "out of time"); };
  /** One page Notion refuses shouldn't hold up the others. */
  const alone = async (job: () => Promise<unknown>) => {
    late();
    try { await job(); return true; } catch (e) {
      if (!(e instanceof NotionError) || e.why !== "refused") throw e;
      console.error("Notion refused a page", e.message);
      problem = "some";
      return false;
    }
  };
  const ours = (c: Child, row: Saved) => [link.bot, row.bot].includes(c.created_by.id) && !c.type.startsWith("child_");

  async function write(w: Want, parent: string): Promise<Saved> {
    let row = find(w);
    const page = { parent: { page_id: parent }, properties: titleOf(w.name), children: w.blocks };
    const refs = { sourceId: w.sourceId, copyId: w.copyId }, done = { ...refs, rootId: root, bot: link.bot, name: w.name, hash: w.hash, check: false, ended: false };
    if (row?.pageId && !(await openPage(call, row.pageId))) await save(row, { pageId: null, hash: null });
    if (!row) [row] = await db.insert(notionPage).values({ userId: me, what: w.what, clientId: w.clientId, ...refs, rootId: root, bot: link.bot, name: w.name }).returning(), rows.push(row);
    else if (!row.pageId) {
      // An earlier try may have made the page without us hearing back.
      const known = new Set(rows.map((r) => r.pageId)), name = row.name;
      const lost = (await childrenOf(call, parent)).find((c) => c.type === "child_page" && c.created_by.id === link.bot && !known.has(c.id) && [name, w.name].includes(c.child_page!.title));
      if (lost) { const p = await openPage(call, lost.id); if (p) await save(row, { pageId: p.id, url: p.url, hash: null }); }
    }
    if (!row.pageId) {
      await save(row, { name: w.name });
      const made = await call<Page>("POST", "pages", page);
      await save(row, { ...done, pageId: made.id, url: made.url });
      return row;
    }
    if (row.hash !== w.hash || row.ended) {
      await save(row, { hash: null });
      if (row.name !== w.name) await call("PATCH", `pages/${row.pageId}`, { properties: titleOf(w.name) });
      const old = (await childrenOf(call, row.pageId)).filter((c) => ours(c, row));
      // The new version goes in first, so the page is never empty.
      await call("PATCH", `blocks/${row.pageId}/children`, { children: w.blocks, position: { type: "start" } });
      for (const c of old) await call("DELETE", `blocks/${c.id}`).catch((e) => { if (!(e instanceof NotionError) || e.why !== "gone") throw e; });
    }
    await save(row, done);
    return row;
  }

  if (all.every((w) => upToDate(find(w), w, root)) && !gone.length) return null;
  if (!(await openPage(call, root))) return "page";
  for (const { page, workouts } of want) {
    if ([page, ...workouts].every((w) => upToDate(find(w), w, root))) continue;
    const row = find(page);
    // Without the client's page, or under another parent page, its workouts start over too.
    if (row && (row.rootId !== root || !row.pageId || !(await openPage(call, row.pageId)))) {
      for (const r of rows.filter((x) => x.clientId === row.clientId)) await save(r, { pageId: null, hash: null, rootId: root });
    }
    let parent = row && upToDate(row, page, root) ? row : undefined;
    if (!parent && !(await alone(async () => { parent = await write(page, root); }))) continue;
    for (const w of workouts) if (!upToDate(find(w), w, root)) await alone(() => write(w, parent!.pageId!));
  }
  // Nothing is deleted in the coach's Notion. It only says that it's over.
  const people = new Set(gone.length ? (await db.select({ id: user.id }).from(user).where(inArray(user.id, gone.map((r) => r.clientId)))).map((u) => u.id) : []);
  const today = new Date().toLocaleDateString("en", { day: "numeric", month: "long", year: "numeric", timeZone: link.timeZone });
  for (const row of gone) await alone(async () => {
    if (row.pageId && row.rootId === root && await openPage(call, row.pageId))
      await call("PATCH", `blocks/${row.pageId}/children`, { children: [endedBlock(row.what === "client" ? `No longer your client. Ended ${today}.` : `No longer in use. Ended ${today}.`)], position: { type: "start" } });
    if (people.has(row.clientId)) await save(row, { ended: true, hash: null, check: false }); else await db.delete(notionPage).where(eq(notionPage.id, row.id));
  });
  return problem;
}

/** Brings a coach's Notion up to date, for as long as `ms` allows. Two runs for one coach never overlap. Null when there's nothing connected. */
export async function syncNotion(coachId: string, ms = 45000): Promise<{ left: number; problem: NotionProblem | null } | null> {
  const deadline = Date.now() + ms, mine = eq(notionLink.userId, coachId);
  const [asked] = await db.update(notionLink).set({ wanted: sql`${notionLink.wanted} + 1` }).where(and(mine, isNotNull(notionLink.rootId))).returning();
  if (!asked) return null;
  // Whoever holds the lock sees that more was asked for and goes round again.
  const [link] = await db.update(notionLink).set({ lockedUntil: new Date(deadline + 60000) }).where(and(mine, or(isNull(notionLink.lockedUntil), lt(notionLink.lockedUntil, new Date())))).returning();
  if (!link) return { left: await countLeft(asked), problem: null };
  for (let now = link; ;) {
    let problem: NotionProblem | null;
    try { problem = await writeAll(now, deadline); } catch (e) {
      problem = !(e instanceof NotionError) ? "busy" : e.why === "token" || e.why === "rights" ? e.why : "busy";
      if (!/out of time/.test((e as Error).message)) console.error("Notion not up to date", (e as Error).message); else problem = null;
    }
    const left = await countLeft(now), over = problem !== null || left > 0;
    const [free] = await db.update(notionLink).set({ lockedUntil: null, problem, ...(!over && { syncedAt: new Date() }) }).where(and(mine, over ? undefined : eq(notionLink.wanted, now.wanted))).returning({ id: notionLink.userId });
    if (free) return { left, problem };
    const [next] = await db.select().from(notionLink).where(mine);
    if (!next?.rootId) return null;
    now = next;
  }
}

/** Once the person has their answer. A failure here never reaches them, and the daily job makes up for it. */
export function updateNotion(coachId: string) {
  after(() => syncNotion(coachId).catch((e: Error) => console.error("Notion not up to date", e.message)));
}

/* ---------- For the coach's pages ---------- */

export type NotionStatus = { workspace: string | null; page: { title: string; url: string } | null; problem: NotionProblem | null; syncedAt: Date | null; left: number };
export async function getNotion(coachId: string): Promise<NotionStatus | null> {
  const [l] = await db.select().from(notionLink).where(eq(notionLink.userId, coachId));
  return l ? { workspace: l.workspace, page: l.rootId ? { title: l.rootTitle ?? "Untitled", url: l.rootUrl! } : null, problem: l.problem, syncedAt: l.syncedAt, left: l.rootId ? await countLeft(l) : 0 } : null;
}
/** Where this client's page is, once it's been made. */
export async function getNotionUrl(coachId: string, clientId: string) {
  const [row] = await db.select({ url: notionPage.url }).from(notionPage).innerJoin(notionLink, and(eq(notionLink.userId, notionPage.userId), eq(notionLink.rootId, notionPage.rootId)))
    .where(and(eq(notionPage.userId, coachId), eq(notionPage.clientId, clientId), eq(notionPage.what, "client"), isNotNull(notionPage.pageId), eq(notionPage.ended, false))).limit(1);
  return row?.url ?? null;
}
