import { searchFoods } from "@/lib/foods";

export function GET(request: Request) {
  const q = new URL(request.url).searchParams.get("q")?.slice(0, 100) ?? "";
  return Response.json(searchFoods(q), { headers: { "Cache-Control": "public, max-age=3600" } });
}
