import { and, eq } from "drizzle-orm";
import { getUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { checkIn, checkInPhoto } from "@/lib/schema";

const uuid = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
/** A check-in picture, only for the person in it. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const me = await getUser(), { id } = await params;
  if (!me || !uuid.test(id)) return new Response(null, { status: 404 });
  const [row] = await db.select({ jpeg: checkInPhoto.jpeg }).from(checkInPhoto).innerJoin(checkIn, eq(checkIn.id, checkInPhoto.checkInId))
    .where(and(eq(checkIn.id, id), eq(checkIn.userId, me.id)));
  if (!row) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(row.jpeg), { headers: { "Content-Type": "image/jpeg", "X-Content-Type-Options": "nosniff", "Cache-Control": "private, no-store" } });
}
