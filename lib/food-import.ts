import { parseCsv } from "./csv.ts";
import type { db as Db } from "./db.ts";
import { findItems, inOrder, meals, type Meal } from "./food.ts";
import { foodEntries } from "./schema.ts";

type Row = { date: string; meal: Meal; dish: string; rice: number; items: string[]; note: string };

// one name for the same kind of entry
const mealNames: Record<string, Meal> = { Fruit: "Fruits", Coffee: "Drink", Shake: "Drink", Merienda: "Snack", Dessert: "Snack" };
const itemNames: Record<string, string> = { "Mixed Carb": "Other carbs", Starchy: "Other carbs", "Soft Drink": "Soft drink", "Fruit Drink": "Fruit drink", Milktea: "Milk tea", Cake: "", None: "", Rice: "" };
const sugary = ["Soft drink", "Juice", "Shake", "Fruit drink", "Milk tea"];
const list = (cell: string) => cell.split(",").map((name) => name.trim()).filter(Boolean);

// reads a CSV export of the food table in Notion. The food groups come from the dish names, because the labels in Notion miss many of them
export function readFood(file: string) {
  const [names, ...cells] = parseCsv(file);
  const rows: Row[] = [];
  let repeated = 0;
  for (const row of cells.map((c) => Object.fromEntries(names.map((name, i) => [name, (c[i] ?? "").trim()])))) {
    if (!row.Date || !row.Dish) continue;
    const date = new Date(`${row.Date} UTC`);
    if (isNaN(date.getTime())) throw new Error(`Unknown date: ${row.Date}`);
    const meal = mealNames[row.Category] ?? row.Category;
    if (!meals.includes(meal as Meal)) throw new Error(`Unknown category: ${row.Category}`);
    const dish = row.Dish.replace(/\s+/g, " ");
    const rice = Number(row["Cups of Rice"]) || 0;
    const tags = list(row.Tag);
    const logged = [...list(row["Carb Type"]), ...list(row["Drink Type"])].map((name) => itemNames[name] ?? name);
    const items = inOrder([
      ...findItems(`${dish} ${row.Notes}`, meal), ...logged,
      ...(row["Fruit | Veggy"] === "Both" ? ["Vegetables"] : []), ...(logged.some((name) => sugary.includes(name)) ? ["Sugary drink"] : []),
      ...(tags.includes("Restaurant/Takeout") ? ["Eating out"] : []), ...(!rice && /rice/i.test(dish) ? ["Other carbs"] : []),
    ]);
    const entry: Row = { date: date.toISOString().slice(0, 10), meal: meal as Meal, dish, rice, items, note: [row.Notes, tags.includes("Instant") && "Instant"].filter(Boolean).join(", ") };
    // the same dish twice in one meal is a copy, but the same drink can be a second cup
    if (meal !== "Drink" && rows.some((r) => r.date === entry.date && r.meal === meal && r.dish === dish)) { repeated++; continue; }
    rows.push(entry);
  }
  return { rows, repeated };
}

// adds only what is not in the database yet, so a newer export can be imported again
export async function importFood(db: typeof Db, rows: Row[]) {
  const key = (e: { date: string; meal: string; dish: string }) => JSON.stringify([e.date, e.meal, e.dish]);
  const saved = new Map<string, number>();
  for (const e of await db.select().from(foodEntries)) saved.set(key(e), (saved.get(key(e)) ?? 0) + 1);
  const added = rows.filter((row) => {
    const left = saved.get(key(row)) ?? 0;
    saved.set(key(row), left - 1);
    return left <= 0;
  });
  await db.transaction(async (tx) => {
    for (let i = 0; i < added.length; i += 200) await tx.insert(foodEntries).values(added.slice(i, i + 200));
  });
  return added.length;
}
