import "server-only";
import type { Food } from "./food";

const BASE = process.env.FOOD_FACTS_URL || "https://world.openfoodfacts.org";
const fields = "product_name,product_name_en,brands,quantity,serving_size,serving_quantity,serving_quantity_unit,nutriments";

type Product = {
  product_name?: string; product_name_en?: string; brands?: string; quantity?: string;
  serving_size?: string; serving_quantity?: number | string; serving_quantity_unit?: string; nutriments?: Record<string, number | string | undefined>;
};
export type Lookup = { found: "yes"; food: Food } | { found: "partly"; name: string } | { found: "no" };

const num = (v: unknown, max: number) => {
  const n = typeof v === "string" && v.trim() ? Number(v) : v;
  return typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= max ? n : null;
};

/** Anyone can edit these records, so anything missing or impossible counts as incomplete. */
export function readProduct(code: string, p: Product): Lookup {
  const title = (p.product_name_en || p.product_name || "").trim(), brand = (p.brands ?? "").split(",")[0].trim();
  const name = (brand && !title.toLowerCase().includes(brand.toLowerCase()) ? `${title}${title ? ", " : ""}${brand}` : title).slice(0, 120);
  const n = p.nutriments ?? {};
  const kj = num(n["energy-kj_100g"] ?? n["energy_100g"], 4000);
  const kcal = num(n["energy-kcal_100g"], 950) ?? (kj === null ? null : kj / 4.184);
  const [protein, carbs, fat] = ["proteins_100g", "carbohydrates_100g", "fat_100g"].map((k) => num(n[k], 100));
  if (!name || kcal === null || protein === null || carbs === null || fat === null || protein + carbs + fat > 105) return { found: "partly", name };
  const metric = p.serving_quantity_unit === "ml" || /\d\s*(ml|cl|l)\b/i.test(`${p.serving_size ?? ""} ${p.quantity ?? ""}`) ? "ml" : "g";
  const serving = num(p.serving_quantity, 2000);
  return {
    found: "yes",
    food: {
      key: `off:${code}`, name, per: { kcal, protein, carbs, fat },
      units: [...(serving ? [{ label: "serving", factor: serving / 100 }] : []), { label: metric, factor: 0.01 }],
    },
  };
}

/** Looks a barcode up on Open Food Facts. Throws if the service can't be reached. */
export async function findProduct(code: string): Promise<Lookup> {
  // Shops reuse these numbers for their own labels, like deli items, so a match would be some other shop's product.
  if (/^(2|02)\d{11,12}$/.test(code) && code.length === 13) return { found: "no" };
  const res = await fetch(`${BASE}/api/v2/product/${code}.json?fields=${fields}`, {
    headers: { "User-Agent": process.env.FOOD_FACTS_AGENT || "WorkoutLog/1.0" }, signal: AbortSignal.timeout(8000), next: { revalidate: 86400 },
  });
  if (res.status === 404) return { found: "no" };
  if (!res.ok) throw new Error(`Open Food Facts answered ${res.status}`);
  const body = await res.json() as { status?: number; product?: Product };
  return body.product && body.status !== 0 ? readProduct(code, body.product) : { found: "no" };
}
