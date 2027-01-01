import "server-only";
import { createCipheriv, createDecipheriv, createHash, hkdfSync, randomBytes } from "node:crypto";
import { and, asc, desc, eq, gte, inArray, isNotNull, isNull, lt, lte, or, sql } from "drizzle-orm";
import { after } from "next/server";
import { db } from "./db";
import { clientBlocks, endedBlock, REMOVED, removedBlock, sessionBlocks, sessionTitle, titleOf, workoutBlocks, type Block } from "./notion-pages";
import type { NotionProblem } from "./notion-problems";
import { dayKey } from "./queries";
import { countRecords } from "./records";
import { isPlanned, scheduleOf } from "./schedule";
import { coaching, notionLink, notionPage, notionWeek, plan, planExercise, user, workout, workoutSet } from "./schema";
import { addDays, weekStart } from "./stats";
import type { Unit } from "./units";

/**
 * Copies a coach's clients and the workouts made for them to the coach's own Notion: one page per client, one page per workout inside it.
 * Also a training log per client, with a page for every workout they finish, and a short summary of each week on the client's page.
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
type Link = typeof notionLink.$inferSelect;
type Want = { what: Saved["what"]; clientId: string; sourceId: string | null; copyId: string | null; workoutId?: string; name: string; blocks: Block[]; hash: string };
type Client = { page: Want; workouts: Want[]; log: Want | null; /** Finished workouts that still have to be written. */ sessions: string[] };

/**
 * Finished workouts that aren't in Notion yet, oldest first. They never change once finished, so the ones already there don't need another look.
 * Only from after the client joined, and never the ones they hide.
 */
async function newSessions(link: Link) {
  if (!link.logFrom) return [];
  return db.select({ id: workout.id, clientId: workout.userId }).from(workout).innerJoin(coaching, and(eq(coaching.clientId, workout.userId), eq(coaching.coachId, link.userId)))
    .where(and(isNotNull(workout.finishedAt), eq(workout.hidden, false), gte(workout.finishedAt, link.logFrom), gte(workout.finishedAt, coaching.createdAt),
      sql`not exists (select 1 from ${notionPage} where ${notionPage.userId} = ${link.userId} and ${notionPage.workoutId} = ${workout.id} and ${notionPage.pageId} is not null and ${notionPage.hash} is not null and not ${notionPage.ended} and ${notionPage.rootId} = ${link.rootId})`))
    .orderBy(asc(workout.finishedAt));
}
/** Session pages of workouts the client has hidden or deleted since. */
async function takenBack(link: Link) {
  return db.select({ row: notionPage, left: workout.id }).from(notionPage).innerJoin(coaching, and(eq(coaching.clientId, notionPage.clientId), eq(coaching.coachId, link.userId))).leftJoin(workout, eq(workout.id, notionPage.workoutId))
    .where(and(eq(notionPage.userId, link.userId), eq(notionPage.what, "session"), eq(notionPage.ended, false), eq(notionPage.rootId, link.rootId!), or(isNull(workout.id), workout.hidden)));
}

/** Writes down how last week went, once it's over. */
async function closeWeek(link: Link) {
  if (!link.weekly) return;
  const week = addDays(weekStart(dayKey(new Date(), link.timeZone)), -7), end = addDays(week, 6), me = link.userId;
  const clients = await db.select({ id: coaching.clientId, since: coaching.createdAt }).from(coaching)
    .where(and(eq(coaching.coachId, me), sql`not exists (select 1 from ${notionWeek} where ${notionWeek.userId} = ${me} and ${notionWeek.clientId} = ${coaching.clientId} and ${notionWeek.week} = ${week})`));
  const ids = clients.filter((c) => dayKey(c.since, link.timeZone) <= end).map((c) => c.id);
  if (!ids.length) return;
  const day = (at: Date) => dayKey(at, link.timeZone), around = (d: string, by: number) => new Date(Date.parse(`${d}T12:00:00Z`) + by * 864e5);
  const [plans, near] = await Promise.all([
    db.select().from(plan).where(and(eq(plan.coachId, me), inArray(plan.userId, ids))),
    db.select({ id: workout.id, who: workout.userId, planId: workout.planId, at: workout.startedAt }).from(workout)
      .where(and(inArray(workout.userId, ids), isNotNull(workout.finishedAt), eq(workout.hidden, false), gte(workout.startedAt, around(week, -2)), lte(workout.startedAt, around(end, 2)))),
  ]);
  const since = new Map(clients.map((c) => [c.id, day(c.since)])), sessions = near.filter((w) => day(w.at) >= week && day(w.at) <= end && day(w.at) >= since.get(w.who)!), records = await countRecords(sessions.map((w) => w.id));
  const days = Array.from({ length: 7 }, (_, i) => addDays(week, i));
  await db.insert(notionWeek).values(ids.map((clientId) => {
    const mine = sessions.filter((w) => w.who === clientId);
    const per = plans.filter((p) => p.userId === clientId).map((p) => {
      const s = scheduleOf(p), planned = s ? days.filter((d) => isPlanned(s, d)).length : 0;
      return { planned, done: Math.min(planned, new Set(mine.filter((w) => w.planId === p.id).map((w) => day(w.at))).size) };
    });
    return { userId: me, clientId, week, workouts: mine.length, planned: per.reduce((n, p) => n + p.planned, 0), done: per.reduce((n, p) => n + p.done, 0), records: mine.reduce((n, w) => n + (records[w.id] ?? 0), 0) };
  })).onConflictDoNothing();
}

async function wanted(link: Link): Promise<Client[]> {
  const { userId: coachId, timeZone } = link;
  const clients = await db.select({ id: user.id, name: user.name, since: coaching.createdAt }).from(coaching).innerJoin(user, eq(user.id, coaching.clientId)).where(eq(coaching.coachId, coachId)).orderBy(asc(coaching.createdAt));
  if (!clients.length) return [];
  const ids = clients.map((c) => c.id);
  const plans = await db.query.plan.findMany({
    where: or(and(eq(plan.coachId, coachId), inArray(plan.userId, ids)), and(eq(plan.userId, coachId), inArray(plan.forClientId, ids))),
    with: { exercises: { orderBy: [asc(planExercise.position)] } }, orderBy: [asc(plan.createdAt)],
  });
  const [weeks, sessions, logs] = await Promise.all([
    link.weekly ? db.select().from(notionWeek).where(and(eq(notionWeek.userId, coachId), inArray(notionWeek.clientId, ids))).orderBy(desc(notionWeek.week)) : [], newSessions(link),
    link.logFrom ? db.select({ id: notionPage.clientId }).from(notionPage).where(and(eq(notionPage.userId, coachId), eq(notionPage.what, "log"))) : [],
  ]);
  const seal = (w: Omit<Want, "hash">): Want => ({ ...w, hash: createHash("sha256").update(JSON.stringify([w.name, w.blocks])).digest("base64") });
  return clients.map((c) => {
    const copies = plans.filter((p) => p.userId === c.id && p.coachId === coachId), own = plans.filter((p) => p.userId === coachId && p.forClientId === c.id);
    const todo = sessions.filter((s) => s.clientId === c.id).map((s) => s.id);
    const routine = (main: (typeof plans)[number], copy?: (typeof plans)[number]) => seal({
      what: "workout", clientId: c.id, sourceId: copy ? copy.sourceId : main.id, copyId: copy?.id ?? null, name: main.name,
      blocks: workoutBlocks({ name: main.name, exercises: main.exercises, sentAt: copy?.sentAt ?? null, note: copy?.coachNote ?? null, days: copy?.days, weeks: copy?.weeks, startsOn: copy?.startsOn }, c.name, timeZone),
    });
    return {
      page: seal({ what: "client", clientId: c.id, sourceId: null, copyId: null, name: c.name, blocks: clientBlocks(c.name, c.since, timeZone, weeks.filter((w) => w.clientId === c.id).slice(0, 26)) }),
      workouts: [...own.map((p) => routine(p, copies.find((x) => x.sourceId === p.id))), ...copies.filter((x) => !own.some((p) => p.id === x.sourceId)).map((x) => routine(x, x))],
      log: todo.length || logs.some((l) => l.id === c.id) ? seal({ what: "log", clientId: c.id, sourceId: null, copyId: null, name: "Training log", blocks: [] }) : null, sessions: todo,
    };
  });
}
const same = (r: Saved, w: Want) => r.what === w.what && r.clientId === w.clientId && (w.what === "client" || w.what === "log" || (!!w.workoutId && r.workoutId === w.workoutId) || (!!w.sourceId && r.sourceId === w.sourceId) || (!!w.copyId && r.copyId === w.copyId));
const upToDate = (r: Saved | undefined, w: Want, root: string) => !!r && !!r.pageId && !r.ended && !r.check && r.hash === w.hash && r.rootId === root;

const pagesOf = (c: Client) => [c.page, ...c.workouts, ...(c.log ? [c.log] : [])];
/** A training log stays as it is when a client leaves. */
const canEnd = (r: Saved) => !r.ended && (r.what === "client" || r.what === "workout");
/** Without the sessions, of which there can be thousands. */
const savedPages = (coachId: string) => db.select().from(notionPage).where(and(eq(notionPage.userId, coachId), sql`${notionPage.what} <> 'session'`));

/** How many pages still have to be written. Looks only at our own records. */
async function countLeft(link: Link) {
  const [want, rows, hidden] = await Promise.all([wanted(link), savedPages(link.userId), takenBack(link)]);
  const all = want.flatMap(pagesOf);
  return all.filter((w) => !upToDate(rows.find((r) => same(r, w)), w, link.rootId!)).length + rows.filter((r) => canEnd(r) && r.rootId === link.rootId && !all.some((w) => same(r, w))).length + want.reduce((n, c) => n + c.sessions.length, 0) + hidden.length;
}

/* ---------- Writing it ---------- */

async function writeAll(link: Link, deadline: number): Promise<NotionProblem | null> {
  const call = notion(openSecret(link.secret), deadline), root = link.rootId!, me = link.userId;
  await closeWeek(link);
  const [want, rows, hidden, [coach]] = await Promise.all([wanted(link), savedPages(me), takenBack(link), db.select({ unit: user.unit }).from(user).where(eq(user.id, me))]);
  const all = want.flatMap(pagesOf), find = (w: Want) => rows.find((r) => same(r, w));
  const gone = rows.filter((r) => canEnd(r) && !all.some((w) => same(r, w)));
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

  async function replace(row: Saved, blocks: Block[]) {
    const old = (await childrenOf(call, row.pageId!)).filter((c) => ours(c, row));
    // The new version goes in first, so the page is never empty.
    if (blocks.length) await call("PATCH", `blocks/${row.pageId}/children`, { children: blocks, position: { type: "start" } });
    for (const c of old) await call("DELETE", `blocks/${c.id}`).catch((e) => { if (!(e instanceof NotionError) || e.why !== "gone") throw e; });
  }
  /** Pages that have to be made again, because the page they were in is gone. */
  const startOver = async (clientId: string, which: Saved["what"][]) => {
    const set = { pageId: null, hash: null, rootId: root };
    await db.update(notionPage).set(set).where(and(eq(notionPage.userId, me), eq(notionPage.clientId, clientId), inArray(notionPage.what, which)));
    for (const r of rows) if (r.clientId === clientId && which.includes(r.what)) Object.assign(r, set);
  };
  async function writeSessions(c: Client, log: Saved) {
    for (let i = 0; i < c.sessions.length; i += 20) {
      const ids = c.sessions.slice(i, i + 20);
      const [list, old, records] = await Promise.all([
        db.query.workout.findMany({ where: and(inArray(workout.id, ids), eq(workout.hidden, false)), with: { sets: { orderBy: [asc(workoutSet.exercisePosition), asc(workoutSet.position)] } }, orderBy: [asc(workout.finishedAt)] }),
        db.select().from(notionPage).where(and(eq(notionPage.userId, me), inArray(notionPage.workoutId, ids))), countRecords(ids),
      ]);
      rows.push(...old);
      for (const w of list) await alone(() => write({
        what: "session", clientId: c.page.clientId, sourceId: null, copyId: null, workoutId: w.id, hash: "done", name: sessionTitle({ name: w.name, finishedAt: w.finishedAt! }, link.timeZone),
        blocks: sessionBlocks({ ...w, finishedAt: w.finishedAt!, records: records[w.id] ?? 0 }, coach.unit as Unit),
      }, log.pageId!, true));
    }
  }

  /** `first` puts a new page above the others. */
  async function write(w: Want, parent: string, first = false): Promise<Saved> {
    let row = find(w);
    const page = { parent: { page_id: parent }, properties: titleOf(w.name), ...(w.blocks.length && { children: w.blocks }), ...(first && { position: { type: "page_start" } }) };
    const refs = { sourceId: w.sourceId, copyId: w.copyId, workoutId: w.workoutId ?? null }, done = { ...refs, rootId: root, bot: link.bot, name: w.name, hash: w.hash, check: false, ended: false };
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
      await replace(row, w.blocks);
    }
    await save(row, done);
    return row;
  }

  if (all.every((w) => upToDate(find(w), w, root)) && !gone.length && !hidden.length && want.every((c) => !c.sessions.length)) return null;
  if (!(await openPage(call, root))) return "page";
  // What a client took back goes first.
  for (const { row, left } of hidden) await alone(async () => {
    if (row.pageId && await openPage(call, row.pageId)) {
      await replace(row, [removedBlock()]);
      await call("PATCH", `pages/${row.pageId}`, { properties: titleOf(REMOVED) });
    }
    if (left) await save(row, { ended: true, hash: null, name: REMOVED, bot: link.bot }); else await db.delete(notionPage).where(eq(notionPage.id, row.id));
  });
  for (const c of want) {
    const { page, workouts, log } = c;
    if (!c.sessions.length && pagesOf(c).every((w) => upToDate(find(w), w, root))) continue;
    const row = find(page);
    // Without the client's page, or under another parent page, its workouts start over too.
    if (row && (row.rootId !== root || !row.pageId || !(await openPage(call, row.pageId)))) {
      await startOver(row.clientId, ["client", "workout", "log", "session"]);
    }
    let parent = row && upToDate(row, page, root) ? row : undefined;
    if (!parent && !(await alone(async () => { parent = await write(page, root); }))) continue;
    for (const w of workouts) if (!upToDate(find(w), w, root)) await alone(() => write(w, parent!.pageId!));
    if (!log) continue;
    const old = find(log);
    if (old?.pageId && !(await openPage(call, old.pageId))) await startOver(log.clientId, ["log", "session"]);
    await alone(async () => { await writeSessions(c, await write(log, parent!.pageId!)); });
  }
  // Nothing else is deleted in the coach's Notion. It only says that it's over.
  const people = new Set(gone.length ? (await db.select({ id: user.id }).from(user).where(inArray(user.id, gone.map((r) => r.clientId)))).map((u) => u.id) : []);
  const today = new Date().toLocaleDateString("en", { day: "numeric", month: "long", year: "numeric", timeZone: link.timeZone });
  for (const row of gone) await alone(async () => {
    if (row.pageId && row.rootId === root && await openPage(call, row.pageId))
      await call("PATCH", `blocks/${row.pageId}/children`, { children: [endedBlock(row.what === "client" ? `No longer your client. Ended ${today}.` : `No longer in use. Ended ${today}.`)], position: { type: "start" } });
    if (people.has(row.clientId)) await save(row, { ended: true, hash: null, check: false }); else await db.delete(notionPage).where(and(eq(notionPage.userId, me), eq(notionPage.clientId, row.clientId), or(eq(notionPage.id, row.id), inArray(notionPage.what, ["log", "session"]))));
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

/** The same for a client's coach, if they have one. */
export function updateNotionOf(clientId: string) {
  after(async () => {
    try {
      const [pair] = await db.select({ coachId: coaching.coachId }).from(coaching).where(eq(coaching.clientId, clientId));
      if (pair) await syncNotion(pair.coachId);
    } catch (e) { console.error("Notion not up to date", (e as Error).message); }
  });
}

/* ---------- For the coach's pages ---------- */

export type NotionStatus = { workspace: string | null; page: { title: string; url: string } | null; problem: NotionProblem | null; syncedAt: Date | null; left: number; log: boolean; weekly: boolean };
export async function getNotion(coachId: string): Promise<NotionStatus | null> {
  const [l] = await db.select().from(notionLink).where(eq(notionLink.userId, coachId));
  return l ? { workspace: l.workspace, page: l.rootId ? { title: l.rootTitle ?? "Untitled", url: l.rootUrl! } : null, problem: l.problem, syncedAt: l.syncedAt, left: l.rootId ? await countLeft(l) : 0, log: !!l.logFrom, weekly: l.weekly } : null;
}
/** Where this client's page is, once it's been made. */
export async function getNotionUrl(coachId: string, clientId: string) {
  const [row] = await db.select({ url: notionPage.url }).from(notionPage).innerJoin(notionLink, and(eq(notionLink.userId, notionPage.userId), eq(notionLink.rootId, notionPage.rootId)))
    .where(and(eq(notionPage.userId, coachId), eq(notionPage.clientId, clientId), eq(notionPage.what, "client"), isNotNull(notionPage.pageId), eq(notionPage.ended, false))).limit(1);
  return row?.url ?? null;
}
