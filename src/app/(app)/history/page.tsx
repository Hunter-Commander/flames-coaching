import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { formatDate, getHistory, getTimeZone } from "@/lib/queries";
import { formatDuration, formatVolume } from "@/lib/units";

export const metadata = { title: "History" };
const PAGE = 50;

export default async function History({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const user = await requireUser();
  const page = Math.max(1, Number.parseInt((await searchParams).page ?? "") || 1);
  const [rows, tz] = await Promise.all([getHistory(user.id, { limit: PAGE + 1, offset: (page - 1) * PAGE }), getTimeZone()]);
  return (
    <>
      <h1>History</h1>
      {!rows.length && <p className="text-muted">{page > 1 ? "Nothing older than this." : <>No finished workouts yet. <Link className="link" href="/today">Start one</Link>.</>}</p>}
      {rows.length > 0 && (
        <ul className="panel divide-y divide-line">
          {rows.slice(0, PAGE).map((w) => (
            <li key={w.id}>
              <Link href={`/workout/${w.id}`} className="flex flex-wrap justify-between gap-x-6 p-4 hover:bg-sunken sm:px-5">
                <span><span className="block font-medium">{w.name}</span><span className="text-sm text-muted">{formatDate(w.startedAt, tz, true)}</span></span>
                <span className="text-sm tabular-nums text-muted sm:text-right">
                  {w.sets} {w.sets === 1 ? "set" : "sets"}, {formatDuration(w.startedAt, w.finishedAt)}
                  {w.volume > 0 && <span className="block">{formatVolume(w.volume, user.unit)} lifted</span>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <div className="flex gap-2">
        {page > 1 && <Link className="btn-quiet" href={`?page=${page - 1}`}>Newer</Link>}
        {rows.length > PAGE && <Link className="btn-quiet" href={`?page=${page + 1}`}>Older</Link>}
      </div>
    </>
  );
}
