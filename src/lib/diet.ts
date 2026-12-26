import { z } from "zod";

/** What people can choose from on the meal plan page. Shared by the browser and the server. */
export const diets = [
  { id: "all", name: "Non-veg", detail: "Chicken, fish, eggs, dairy and plants" }, { id: "fish", name: "Fish, no meat", detail: "Fish, eggs, dairy and plants" },
  { id: "egg", name: "Veg with eggs", detail: "Eggs, dairy and plants" }, { id: "veg", name: "Veg", detail: "Dairy and plants, no eggs" }, { id: "vegan", name: "Vegan", detail: "Only plants" },
] as const;
export const allergens = [
  { id: "milk", name: "Milk" }, { id: "egg", name: "Eggs" }, { id: "gluten", name: "Wheat and gluten" }, { id: "peanut", name: "Peanuts" }, { id: "nut", name: "Tree nuts" },
  { id: "soy", name: "Soy" }, { id: "sesame", name: "Sesame" }, { id: "fish", name: "Fish" }, { id: "shellfish", name: "Shellfish" },
] as const;
export type Diet = (typeof diets)[number]["id"];
export type Allergen = (typeof allergens)[number]["id"];
export type Eating = { diet: Diet; avoid: Allergen[] };

export const eatingInput = z.object({ diet: z.enum(diets.map((d) => d.id)), avoid: z.array(z.enum(allergens.map((a) => a.id))).max(allergens.length) });
export const dietName = (id: Diet) => diets.find((d) => d.id === id)!.name;
export const avoidText = (list: Allergen[]) => allergens.filter((a) => list.includes(a.id)).map((a, i) => (i ? a.name.toLowerCase() : a.name)).join(", ");
