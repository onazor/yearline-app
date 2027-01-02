"use server";

import { and, eq, max, notInArray, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { requireLogin } from "@/lib/auth";
import { income, incomeCategories, tagColors } from "@/lib/expense-schema";
import { expensesDb } from "@/lib/expenses-db";
import { parsePeso } from "@/lib/format";
import { isDate } from "@/lib/progress";

const text = (form: FormData, name: string) => String(form.get(name) ?? "").trim();

// an own category that no income uses disappears, so a typing mistake does not stay in the list
async function removeUnused() {
  const used = expensesDb.select({ id: income.categoryId }).from(income);
  await expensesDb.delete(incomeCategories).where(and(notInArray(incomeCategories.name, ["Full-time", "Part-time", "Scholarship"]), notInArray(incomeCategories.id, used)));
  revalidatePath("/", "layout");
}

// returns a message when something is wrong with the input
export async function saveIncome(id: number | null, form: FormData) {
  await requireLogin();
  const [date, name, categoryName] = [text(form, "date"), text(form, "name"), text(form, "category")];
  const amount = parsePeso(text(form, "amount"));
  if (!isDate(date)) return "Enter a valid date.";
  if (!name) return "Enter where the money came from.";
  if (!amount || !Number.isFinite(amount)) return "Enter an amount other than 0.";
  if (!categoryName) return "Choose a category.";
  let [category] = await expensesDb.select().from(incomeCategories).where(eq(sql`lower(${incomeCategories.name})`, categoryName.toLowerCase()));
  if (!category && !form.has("create")) return "Choose a category from the list, or create a new one there.";
  if (!category) {
    // a new category goes to the end of the list, and takes the next color
    const [{ last }] = await expensesDb.select({ last: max(incomeCategories.sortOrder) }).from(incomeCategories);
    const sortOrder = (last ?? -1) + 1;
    [category] = await expensesDb.insert(incomeCategories).values({ name: categoryName, color: tagColors[(sortOrder + 4) % tagColors.length], sortOrder }).returning();
  }

  const values = { date, name, amount, categoryId: category.id };
  const saved = id ? await expensesDb.update(income).set(values).where(eq(income.id, id)).returning() : await expensesDb.insert(income).values(values).returning();
  await removeUnused();
  if (!saved.length) return "This income was already deleted.";
}

export async function deleteIncome(id: number) {
  await requireLogin();
  await expensesDb.delete(income).where(eq(income.id, id));
  await removeUnused();
}
