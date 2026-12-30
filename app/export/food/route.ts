import { asc } from "drizzle-orm";
import { requireLogin } from "@/lib/auth";
import { toCsv } from "@/lib/csv";
import { db } from "@/lib/db";
import { itemName } from "@/lib/food";
import { today } from "@/lib/progress";
import { foodEntries } from "@/lib/schema";

export async function GET() {
  await requireLogin();
  const rows = await db.select().from(foodEntries).orderBy(asc(foodEntries.date), asc(foodEntries.id));
  const csv = toCsv([["Date", "Meal", "Dish", "Cups of rice", "What is in it", "Note"], ...rows.map((r) => [r.date, r.meal, r.dish, r.rice, r.items.map(itemName).join(", "), r.note])]);
  // the first character tells Excel that the file is UTF-8, so letters like ñ are correct
  return new Response("\ufeff" + csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="yearline-food-${today()}.csv"`, "Cache-Control": "no-store" } });
}
