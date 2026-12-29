import { and, asc, count, desc, eq, gt, gte, inArray, isNull, like, lt, lte, ne, not, notInArray, or, sql, type SQL } from "drizzle-orm";
import { roundPeso } from "./budget.ts";
import { expenseCategories, expenses } from "./expense-schema.ts";
import { expensesDb } from "./expenses-db.ts";
import { isReady, periodDates, type Filter, type FilterSet } from "./filters.ts";
import { parsePeso } from "./format.ts";

export type Expense = typeof expenses.$inferSelect;

export const findCategories = () => expensesDb.select().from(expenseCategories).orderBy(asc(expenseCategories.sortOrder), asc(expenseCategories.id));

// "%" and "_" have a special meaning in a search, so they are escaped
const escaped = (text: string) => text.trim().replace(/[\\%_]/g, "\\$&");
export const nameHas = (text: string) => like(expenses.name, sql`${`%${escaped(text)}%`} escape '\\'`);

function condition({ property, operator, value }: Filter, today: string): SQL | undefined {
  const { date, name, amount, categoryId } = expenses;
  if (property === "date") {
    const { from, to } = operator === "in" ? periodDates(value, today)! : operator === "between" ? { from: value.split("~")[0], to: value.split("~")[1] } : { from: value, to: value };
    if (operator === "empty") return isNull(date);
    return operator === "before" ? lt(date, from) : operator === "after" ? gt(date, to) : operator === "until" ? lte(date, to) : operator === "from" ? gte(date, from) : and(gte(date, from), lte(date, to));
  }
  if (property === "amount") {
    const compare = { is: eq, not: ne, above: gt, below: lt, least: gte, most: lte }[operator]!;
    return compare(amount, parsePeso(value));
  }
  if (property === "category") return (operator === "not" ? notInArray : inArray)(categoryId, value.split(",").map(Number));
  if (operator === "is" || operator === "not") return (operator === "is" ? eq : ne)(sql`lower(${name})`, value.trim().toLowerCase());
  if (operator === "starts" || operator === "ends") return like(name, sql`${operator === "starts" ? `${escaped(value)}%` : `%${escaped(value)}`} escape '\\'`);
  return operator === "contains" ? nameHas(value) : not(nameHas(value));
}

export function matching({ filters, any }: FilterSet, today: string) {
  const conditions = filters.filter(isReady).map((f) => condition(f, today));
  return any ? or(...conditions) : and(...conditions);
}

// expenses of the same day stay in the order in which they were added
export function findExpenses(where: SQL | undefined, newestFirst: boolean, limit: number) {
  const order = newestFirst ? desc : asc;
  return expensesDb.select().from(expenses).where(where).orderBy(order(expenses.date), order(expenses.id)).limit(limit);
}

export async function addUpExpenses(where: SQL | undefined) {
  const [row] = await expensesDb.select({ count: count(), total: sql<number>`coalesce(sum(${expenses.amount}), 0)` }).from(expenses).where(where);
  return { count: row.count, total: roundPeso(row.total) };
}

export async function spentByCategory(month: string) {
  const rows = await expensesDb.select({ id: expenses.categoryId, total: sql<number>`sum(${expenses.amount})` }).from(expenses).where(and(gte(expenses.date, `${month}-01`), lte(expenses.date, `${month}-31`))).groupBy(expenses.categoryId);
  return new Map(rows.map((r) => [r.id, roundPeso(r.total)]));
}
