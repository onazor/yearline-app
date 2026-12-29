"use server";

import { and, desc, eq, lt, max, ne, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { requireLogin } from "@/lib/auth";
import { isMonth } from "@/lib/budget";
import { categoryIcons } from "@/lib/category-icons";
import { expenseCategories, expenses, limits, tagColors } from "@/lib/expense-schema";
import { expensesDb } from "@/lib/expenses-db";
import { parsePeso } from "@/lib/format";
import { isDate } from "@/lib/progress";

// each action returns a message when something is wrong with the input

const text = (form: FormData, name: string) => String(form.get(name) ?? "").trim();
const sameName = (name: string) => sql`lower(${expenseCategories.name}) = ${name.toLowerCase()}`;

// a new category goes to the end of the list, and takes the next color
async function addCategory(name: string, icon = "Label") {
  const [{ last }] = await expensesDb.select({ last: max(expenseCategories.sortOrder) }).from(expenseCategories);
  const sortOrder = (last ?? -1) + 1;
  const [category] = await expensesDb.insert(expenseCategories).values({ name, icon, color: tagColors[sortOrder % tagColors.length], sortOrder }).returning();
  return category;
}

export async function saveExpense(id: number | null, form: FormData) {
  await requireLogin();
  const [date, name, categoryName] = [text(form, "date"), text(form, "name"), text(form, "category")];
  const amount = parsePeso(text(form, "amount"));
  if (!isDate(date)) return "Enter a valid date.";
  if (!name) return "Enter what the expense was.";
  if (!amount || !Number.isFinite(amount)) return "Enter an amount other than 0.";
  if (!categoryName) return "Choose a category.";
  const [found] = await expensesDb.select().from(expenseCategories).where(sameName(categoryName));
  if (!found && !form.has("create")) return "Choose a category from the list, or create a new one there.";

  const values = { date, name, amount, categoryId: (found ?? await addCategory(categoryName)).id };
  const saved = id ? await expensesDb.update(expenses).set(values).where(eq(expenses.id, id)).returning() : await expensesDb.insert(expenses).values(values).returning();
  if (!saved.length) return "This expense was already deleted.";
  revalidatePath("/expenses", "layout");
}

export async function deleteExpense(id: number) {
  await requireLogin();
  await expensesDb.delete(expenses).where(eq(expenses.id, id));
  revalidatePath("/expenses", "layout");
}

// saves the name and icon of a category, and its limit from this month on, and an empty id adds a category
export async function saveCategory(id: number | null, month: string, form: FormData) {
  await requireLogin();
  const name = text(form, "name");
  const icon = text(form, "icon");
  const limit = text(form, "limit");
  const amount = parsePeso(limit);
  if (!isMonth(month)) return "Choose a month.";
  if (!name) return "Enter a name.";
  if (!Object.hasOwn(categoryIcons, icon)) return "Choose an icon.";
  if (limit && !(amount >= 0 && Number.isFinite(amount))) return "Enter a limit of 0 or more.";
  if (await expensesDb.$count(expenseCategories, and(sameName(name), id ? ne(expenseCategories.id, id) : undefined))) return "There is already a category with this name.";

  if (id) {
    const saved = await expensesDb.update(expenseCategories).set({ name, icon }).where(eq(expenseCategories.id, id)).returning();
    if (!saved.length) return "This category was already deleted.";
  }
  const categoryId = id ?? (await addCategory(name, icon)).id;

  // a limit that is the same as before needs no row of its own
  const [before] = await expensesDb.select().from(limits).where(and(eq(limits.categoryId, categoryId), lt(limits.month, month))).orderBy(desc(limits.month)).limit(1);
  if (limit && before?.amount !== amount) await expensesDb.insert(limits).values({ categoryId, month, amount }).onConflictDoUpdate({ target: [limits.categoryId, limits.month], set: { amount } });
  else if (limit || !before) await expensesDb.delete(limits).where(and(eq(limits.categoryId, categoryId), eq(limits.month, month)));
  else return "Enter a limit. Use 0 if you do not plan to spend on this.";
  revalidatePath("/expenses", "layout");
}

export async function deleteCategory(id: number) {
  await requireLogin();
  if (await expensesDb.$count(expenses, eq(expenses.categoryId, id))) return "This category has expenses. Move them to another category first.";
  await expensesDb.delete(expenseCategories).where(eq(expenseCategories.id, id));
  revalidatePath("/expenses", "layout");
}
