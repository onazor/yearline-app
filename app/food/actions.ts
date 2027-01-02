"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { requireLogin } from "@/lib/auth";
import { db } from "@/lib/db";
import { allHabits, allItems, hiddenKey, inOrder, isSameWord, itemGroup, itemGroups, itemName, ownItems, ownMeals, readMeal, targetStart, type Habit } from "@/lib/food";
import { parseAmount } from "@/lib/format";
import { isDate, today } from "@/lib/progress";
import { foodEntries, foodHabits, foodTargets } from "@/lib/schema";

// each action returns a message when something is wrong with the input

const text = (form: FormData, name: string) => String(form.get(name) ?? "").trim();

export async function saveFood(id: number | null, form: FormData) {
  await requireLogin();
  const [date, dish] = [text(form, "date"), text(form, "dish")];
  const meal = readMeal(text(form, "meal"), ownMeals(await db.selectDistinct({ meal: foodEntries.meal }).from(foodEntries)));
  const rice = parseAmount(text(form, "rice") || "0");
  if (!isDate(date)) return "Enter a valid date.";
  if (!meal) return "Choose a meal.";
  // the filters write names with commas between them
  if (meal.length > 20 || meal.includes(",")) return "Use at most 20 letters for a meal, without commas.";
  if (!dish) return "Enter what you ate or drank.";
  if (!(rice >= 0 && rice <= 20)) return "Enter the cups of rice as a number from 0 to 20.";

  // the ready words in their order, then the own words
  const items = form.getAll("item").map(String);
  const own = ownItems([{ items }]);
  if (own.some((item) => !itemName(item) || item.includes(",") || (item.includes(": ") && !Object.hasOwn(itemGroups, itemGroup(item)!)))) return "Choose what is in it from the list.";
  if (own.some((item) => itemName(item).length > 30)) return "Use at most 30 letters for each thing that is in it.";

  const values = { date, meal, dish, rice, items: [...inOrder(items), ...own], note: text(form, "note") };
  const saved = id ? await db.update(foodEntries).set(values).where(eq(foodEntries.id, id)).returning() : await db.insert(foodEntries).values(values).returning();
  if (!saved.length) return "This entry was already deleted.";

  // an own word has one category, so choosing another one also moves it in the other entries
  const chosen = own.filter(itemGroup);
  if (chosen.length) {
    const move = (item: string) => (allItems.includes(item) ? item : chosen.find((c) => isSameWord(c, item)) ?? item);
    const others = (await db.select().from(foodEntries)).filter((e) => e.items.some((item) => move(item) !== item));
    for (const e of others) await db.update(foodEntries).set({ items: [...new Set(e.items.map(move))] }).where(eq(foodEntries.id, e.id));
  }
  revalidatePath("/food", "layout");
}

export async function deleteFood(id: number) {
  await requireLogin();
  await db.delete(foodEntries).where(eq(foodEntries.id, id));
  revalidatePath("/food", "layout");
}

// removes a word from the list of "What is in it", or puts it back. The food log stays the same
export async function hideItem(item: string, hide: boolean) {
  await requireLogin();
  const key = hiddenKey(item);
  if (key === "hidden:" || key.length > 40) return "This word does not exist.";
  if (hide) await db.insert(foodHabits).values({ key, isFocus: false }).onConflictDoNothing();
  else await db.delete(foodHabits).where(eq(foodHabits.key, key));
  revalidatePath("/food", "layout");
}

const findHabit = async (key: string) => allHabits(await db.select().from(foodHabits)).find((h) => h.key === key);

// a new target starts this week, or after a short one, so the weeks before it keep their result. An empty amount means no target
export async function saveFoodTarget(habit: string, form: FormData) {
  await requireLogin();
  const amount = text(form, "amount") ? Number(text(form, "amount")) : null;
  if (!(await findHabit(habit))) return "This habit does not exist.";
  if (amount !== null && !(Number.isInteger(amount) && amount >= 0 && amount <= 21)) return "Enter a whole number from 0 to 21, or nothing for no target.";
  const startDate = targetStart(today());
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

// a new habit counts one item of the food log, and its target starts as in saveFoodTarget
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
  await db.batch([db.insert(foodHabits).values({ key, isFocus, name, item, rule, unit }), db.insert(foodTargets).values({ habit: key, startDate: targetStart(today()), amount })]);
  revalidatePath("/food", "layout");
}

// deletes a habit that was added in the app, with its targets. The food log stays the same
export async function deleteHabit(key: string) {
  await requireLogin();
  if (!(await findHabit(key))?.isOwn) return "This habit cannot be deleted.";
  await db.batch([db.delete(foodHabits).where(eq(foodHabits.key, key)), db.delete(foodTargets).where(eq(foodTargets.habit, key))]);
  revalidatePath("/food", "layout");
}
