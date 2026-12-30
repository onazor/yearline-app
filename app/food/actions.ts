"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { requireLogin } from "@/lib/auth";
import { db } from "@/lib/db";
import { allHabits, allItems, inOrder, meals, ownItems, readItems, type Habit, type Meal } from "@/lib/food";
import { parseAmount } from "@/lib/format";
import { isDate, periodStart, today } from "@/lib/progress";
import { foodEntries, foodHabits, foodTargets } from "@/lib/schema";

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

  // the ready words in their order, then the own words
  const items = form.getAll("item").flatMap((item) => readItems(String(item), allItems));
  if (items.some((item) => item.length > 30)) return "Use at most 30 letters for each thing that is in it.";

  const values = { date, meal, dish, rice, items: [...inOrder(items), ...ownItems([{ items }])], note: text(form, "note") };
  const saved = id ? await db.update(foodEntries).set(values).where(eq(foodEntries.id, id)).returning() : await db.insert(foodEntries).values(values).returning();
  if (!saved.length) return "This entry was already deleted.";
  revalidatePath("/food", "layout");
}

export async function deleteFood(id: number) {
  await requireLogin();
  await db.delete(foodEntries).where(eq(foodEntries.id, id));
  revalidatePath("/food", "layout");
}

const findHabit = async (key: string) => allHabits(await db.select().from(foodHabits)).find((h) => h.key === key);

// a new target starts this week, so the weeks before it keep their result. An empty amount means no target
export async function saveFoodTarget(habit: string, form: FormData) {
  await requireLogin();
  const amount = text(form, "amount") ? Number(text(form, "amount")) : null;
  if (!(await findHabit(habit))) return "This habit does not exist.";
  if (amount !== null && !(Number.isInteger(amount) && amount >= 0 && amount <= 21)) return "Enter a whole number from 0 to 21, or nothing for no target.";
  const startDate = periodStart(today(), "week");
  await db.insert(foodTargets).values({ habit, startDate, amount }).onConflictDoUpdate({ target: [foodTargets.habit, foodTargets.startDate], set: { amount, isStep: false } });
  revalidatePath("/food", "layout");
}

// the Food log shows the habits in Focus
export async function moveHabit(key: string, isFocus: boolean) {
  await requireLogin();
  if (!(await findHabit(key))) return "This habit does not exist.";
  await db.insert(foodHabits).values({ key, isFocus }).onConflictDoUpdate({ target: foodHabits.key, set: { isFocus } });
  revalidatePath("/food", "layout");
}

// a new habit counts one item of the food log, and its target starts this week
export async function addHabit(isFocus: boolean, form: FormData) {
  await requireLogin();
  const [item, rule, unit] = [text(form, "item"), text(form, "rule") as Habit["rule"], text(form, "unit") as Habit["unit"]];
  const name = text(form, "name") || item;
  const amount = Number(text(form, "amount") || NaN);
  if (!allItems.includes(item)) return "Choose what to count.";
  if (!["at least", "at most"].includes(rule) || !["days", "meals"].includes(unit)) return "Choose a target.";
  const [least, most] = [rule === "at least" ? 1 : 0, unit === "days" ? 7 : 21];
  if (!(Number.isInteger(amount) && amount >= least && amount <= most)) return `Enter a whole number from ${least} to ${most}.`;
  if (name.length > 40) return "Use a name with at most 40 letters.";
  if (allHabits(await db.select().from(foodHabits)).some((h) => h.name.toLowerCase() === name.toLowerCase())) return `There is already a habit with the name ${name}.`;

  const key = crypto.randomUUID();
  await db.batch([db.insert(foodHabits).values({ key, isFocus, name, item, rule, unit }), db.insert(foodTargets).values({ habit: key, startDate: periodStart(today(), "week"), amount })]);
  revalidatePath("/food", "layout");
}

// deletes a habit that was added in the app, with its targets. The food log stays the same
export async function deleteHabit(key: string) {
  await requireLogin();
  if (!(await findHabit(key))?.isOwn) return "This habit cannot be deleted.";
  await db.batch([db.delete(foodHabits).where(eq(foodHabits.key, key)), db.delete(foodTargets).where(eq(foodTargets.habit, key))]);
  revalidatePath("/food", "layout");
}
