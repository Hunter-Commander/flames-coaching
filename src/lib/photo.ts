import "server-only";
import { randomUUID } from "node:crypto";
import { and, eq, isNotNull, ne, notLike } from "drizzle-orm";
import { db } from "./db";
import { account, user, userPhoto } from "./schema";

/**
 * Profile pictures, kept in our own database. Google's picture is copied rather than linked to, so nobody's browser has to
 * contact Google to show a person, and an address that Google retires breaks nothing.
 * `user.image` holds the address under /api/photo. That ends in a random id which changes with every picture.
 */
const uuid = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const LIMIT = 1_000_000;
export const PATH = "/api/photo/";

export function typeOf(data: Uint8Array) {
  const starts = (...bytes: number[]) => bytes.every((b, i) => data[i] === b);
  return starts(0xff, 0xd8, 0xff) ? "image/jpeg" : starts(0x89, 0x50, 0x4e, 0x47) ? "image/png"
    : starts(0x52, 0x49, 0x46, 0x46) && Buffer.from(data.subarray(8, 12)).toString("latin1") === "WEBP" ? "image/webp" : null;
}

/** The picture's address from the token Google signed, or null when it isn't on Google's picture server. */
function pictureIn(idToken: string | null) {
  try {
    const { picture } = JSON.parse(Buffer.from(idToken!.split(".")[1], "base64url").toString()), url = new URL(picture);
    return url.protocol === "https:" && !url.port && /^lh\d+\.googleusercontent\.com$/.test(url.hostname) ? url.href : null;
  } catch { return null; }
}
async function googlePicture(userId: string) {
  const [row] = await db.select({ idToken: account.idToken }).from(account).where(and(eq(account.userId, userId), eq(account.providerId, "google"))).limit(1);
  return row ? pictureIn(row.idToken) : null;
}

async function download(url: string) {
  // The size is part of the address. 400 pixels stay sharp on every screen it's shown on.
  const answer = await fetch(url.replace(/=s\d+(-c)?$/, "=s400-c"), { redirect: "error", signal: AbortSignal.timeout(2500) });
  if (!answer.ok || Number(answer.headers.get("content-length") ?? 0) > LIMIT) throw new Error(`Google's picture: ${answer.status}`);
  const data = Buffer.from(await answer.arrayBuffer()), type = typeOf(data);
  if (!type || data.length > LIMIT) throw new Error("Google's picture can't be used");
  return { data, type };
}

/** Null removes the picture. What's left remembers that, so Google's doesn't come back by itself. */
export async function keepPhoto(userId: string, picture: { data: Buffer; type: string } | null, google: string | null = null, byItself = false) {
  const id = randomUUID(), set = { id, data: picture?.data ?? null, type: picture?.type ?? null, google };
  await db.transaction(async (tx) => {
    const [done] = await tx.insert(userPhoto).values({ userId, ...set })
      .onConflictDoUpdate({ target: userPhoto.userId, set, setWhere: byItself ? and(isNotNull(userPhoto.google), ne(userPhoto.google, google!)) : undefined }).returning({ id: userPhoto.id });
    if (done) await tx.update(user).set({ image: picture ? `${PATH}${id}` : null }).where(eq(user.id, userId));
  });
}

/** Runs when someone signs in with Google or connects it. Their own picture, or having none, always stays. */
export async function copyGooglePhoto(userId: string) {
  try {
    const url = await googlePicture(userId), [now] = await db.select({ google: userPhoto.google }).from(userPhoto).where(eq(userPhoto.userId, userId));
    if (url && (!now || (now.google && now.google !== url))) await keepPhoto(userId, await download(url), url, true);
  } catch (e) { console.error("Google's picture not copied", (e as Error).message); }
  // Accounts start with Google's own address in here. Without a copy there's nothing to show.
  await db.update(user).set({ image: null }).where(and(eq(user.id, userId), notLike(user.image, `${PATH}%`)));
}

export async function takeGoogle(userId: string) {
  const url = await googlePicture(userId);
  if (!url) return false;
  await keepPhoto(userId, await download(url), url);
  return true;
}

/** Whether Google has a picture of them that isn't the one showing. */
export async function canTakeGoogle(userId: string, idToken: string | null) {
  const url = pictureIn(idToken);
  if (!url) return false;
  const [now] = await db.select({ google: userPhoto.google }).from(userPhoto).where(eq(userPhoto.userId, userId));
  return now?.google !== url;
}

/** Open to whoever has the address: an invite shows the coach before signing in. */
export async function servePhoto(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [row] = uuid.test(id) ? await db.select({ data: userPhoto.data, type: userPhoto.type }).from(userPhoto).where(eq(userPhoto.id, id)) : [];
  if (!row?.data) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(row.data), { headers: { "Content-Type": row.type!, "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; sandbox", "Cross-Origin-Resource-Policy": "same-origin", "Cache-Control": "private, max-age=31536000, immutable" } });
}
