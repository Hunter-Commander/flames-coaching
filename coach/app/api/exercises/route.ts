import { searchExercises, summarize } from "@/lib/exercises";

export function GET(request: Request) {
  const p = new URL(request.url).searchParams;
  const results = searchExercises({ q: p.get("q")?.slice(0, 100), muscle: p.get("muscle") ?? undefined });
  return Response.json(results.slice(0, 40).map(summarize), {
    headers: { "Cache-Control": "public, max-age=3600" },
  });
}
