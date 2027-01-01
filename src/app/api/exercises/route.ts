import { findExercises, summarize } from "@/lib/exercises";

export function GET(request: Request) {
  const p = new URL(request.url).searchParams;
  const { found, close } = findExercises({ q: p.get("q")?.slice(0, 100), muscle: p.get("muscle") ?? undefined });
  return Response.json(found.slice(0, 60).map(summarize), {
    headers: { "Cache-Control": "public, max-age=3600", ...(close && { "X-Closest": "1" }) },
  });
}
