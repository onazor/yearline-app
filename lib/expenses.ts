import { and, asc, desc, eq, gte, isNull, like, lte, sql, type SQL } from "drizzle-orm";
import { roundPeso } from "./budget.ts";
import { expenseCategories, expenses } from "./expense-schema.ts";
import { expensesDb } from "./expenses-db.ts";

export type Expense = typeof expenses.$inferSelect;

export const findCategories = () => expensesDb.select().from(expenseCategories).orderBy(asc(expenseCategories.sortOrder), asc(expenseCategories.id));

export const inPeriod = (from: string, to: string) => and(gte(expenses.date, from), lte(expenses.date, to));

export const inCategory = (id?: number) => (id ? eq(expenses.categoryId, id) : undefined);

export const withoutDate = isNull(expenses.date);

// "%" and "_" have a special meaning in a search, so they are escaped
export const nameHas = (text: string) => like(expenses.name, sql`${`%${text.replace(/[\\%_]/g, "\\$&")}%`} escape '\\'`);

// expenses of the same day stay in the order in which they were added
export function findExpenses(where: SQL | undefined, newestFirst = false) {
  const order = newestFirst ? desc : asc;
  return expensesDb.select().from(expenses).where(where).orderBy(order(expenses.date), order(expenses.id));
}

// what was spent in each month of a year, such as "2027-01"
export async function spentByMonth(year: number, categoryId?: number) {
  const month = sql<string>`substr(${expenses.date}, 1, 7)`;
  const rows = await expensesDb.select({ month, total: sql<number>`sum(${expenses.amount})` }).from(expenses).where(and(inPeriod(`${year}-01-01`, `${year}-12-31`), inCategory(categoryId))).groupBy(month);
  return new Map(rows.map((r) => [r.month, roundPeso(r.total)]));
}

export async function spentByCategory(month: string) {
  const rows = await expensesDb.select({ id: expenses.categoryId, total: sql<number>`sum(${expenses.amount})` }).from(expenses).where(inPeriod(`${month}-01`, `${month}-31`)).groupBy(expenses.categoryId);
  return new Map(rows.map((r) => [r.id, roundPeso(r.total)]));
}
