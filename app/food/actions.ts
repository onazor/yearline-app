"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { requireLogin } from "@/lib/auth";
import { db } from "@/lib/db";
import { habits, inOrder, meals, type Meal } from "@/lib/food";
import { parseAmount } from "@/lib/format";
import { isDate, periodStart, today } from "@/lib/progress";
import { foodEntries, foodPlan, foodTargets } from "@/lib/schema";

// each action returns a message when something is wrong with the input

const text = (form: FormData, name: string) => String(form.get(name) ?? "").trim();

export async function saveFood(id: number | null, form: FormData) {
  await requireLogin();
  const [date, meal, dish] = [text(form, "date"), text(form, "meal") as Meal, text(form, "dish")];
  const rice = parseAmount(text(form, "rice") || "0");
  if (!isDate(date)) return "Enter a valid date.";
  if (!meals.includes(meal)) return "Choose a meal.";
  if (!dish) return "Enter what you ate or drank.";
  if (!(rice >= 0 && rice <= 20)) return "Enter the cups of rice as a number from 0 to 20.";

  const values = { date, meal, dish, rice, items: inOrder(form.getAll("item").map(String)), note: text(form, "note") };
  const saved = id ? await db.update(foodEntries).set(values).where(eq(foodEntries.id, id)).returning() : await db.insert(foodEntries).values(values).returning();
  if (!saved.length) return "This entry was already deleted.";
  revalidatePath("/food", "layout");
}

export async function deleteFood(id: number) {
  await requireLogin();
  await db.delete(foodEntries).where(eq(foodEntries.id, id));
  revalidatePath("/food", "layout");
}

// a new target starts this week, so the weeks before it keep their result. An empty amount means no target
export async function saveFoodTarget(habit: string, form: FormData) {
  await requireLogin();
  const amount = text(form, "amount") ? Number(text(form, "amount")) : null;
  if (!habits.some((h) => h.key === habit)) return "This habit does not exist.";
  if (amount !== null && !(Number.isInteger(amount) && amount >= 0 && amount <= 21)) return "Enter a whole number from 0 to 21, or nothing for no target.";
  const startDate = periodStart(today(), "week");
  await db.insert(foodTargets).values({ habit, startDate, amount }).onConflictDoUpdate({ target: [foodTargets.habit, foodTargets.startDate], set: { amount, isStep: false } });
  revalidatePath("/food", "layout");
}

// an empty dish removes the planned meal, and weekday 0 is the shopping list
export async function savePlan(weekday: number, meal: string, dish: string) {
  await requireLogin();
  const isMeal = weekday >= 1 && weekday <= 7 && meals.includes(meal as Meal);
  if (!Number.isInteger(weekday) || !(isMeal || (weekday === 0 && meal === "Shopping list"))) return "Choose a day and a meal.";
  if (dish.trim()) await db.insert(foodPlan).values({ weekday, meal, dish: dish.trim() }).onConflictDoUpdate({ target: [foodPlan.weekday, foodPlan.meal], set: { dish: dish.trim() } });
  else await db.delete(foodPlan).where(and(eq(foodPlan.weekday, weekday), eq(foodPlan.meal, meal)));
  revalidatePath("/food", "layout");
}
