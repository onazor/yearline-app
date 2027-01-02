import { and, asc, count, desc, eq, gt, gte, inArray, isNull, like, lt, lte, ne, not, notInArray, or, sql, type SQL } from "drizzle-orm";
import { roundPeso } from "./budget.ts";
import { expenseCategories, expenses, income, incomeCategories } from "./expense-schema.ts";
import { expensesDb } from "./expenses-db.ts";
import { isReady, periodDates, type Filter, type FilterSet } from "./filters.ts";
import { parsePeso } from "./format.ts";

export type Expense = typeof expenses.$inferSelect;

// income has the same columns as expenses, so the queries below take either table
export const incomeTable = income as unknown as typeof expenses;

export const findCategories = () => expensesDb.select().from(expenseCategories).orderBy(asc(expenseCategories.sortOrder), asc(expenseCategories.id));
export const findIncomeCategories = () => expensesDb.select().from(incomeCategories).orderBy(asc(incomeCategories.sortOrder), asc(incomeCategories.id));

// "%" and "_" have a special meaning in a search, so they are escaped
const escaped = (text: string) => text.trim().replace(/[\\%_]/g, "\\$&");
export const nameHas = (text: string, table = expenses) => like(table.name, sql`${`%${escaped(text)}%`} escape '\\'`);

function condition({ property, operator, value }: Filter, today: string, table: typeof expenses): SQL | undefined {
  const { date, name, amount, categoryId } = table;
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
  return operator === "contains" ? nameHas(value, table) : not(nameHas(value, table));
}

export function matching({ filters, any }: FilterSet, today: string, table = expenses) {
  const conditions = filters.filter(isReady).map((f) => condition(f, today, table));
  return any ? or(...conditions) : and(...conditions);
}

// expenses of the same day stay in the order in which they were added
export function findExpenses(where: SQL | undefined, newestFirst: boolean, limit: number, table = expenses) {
  const order = newestFirst ? desc : asc;
  return expensesDb.select().from(table).where(where).orderBy(order(table.date), order(table.id)).limit(limit);
}

export async function addUpExpenses(where: SQL | undefined, table = expenses) {
  const [row] = await expensesDb.select({ count: count(), total: sql<number>`coalesce(sum(${table.amount}), 0)` }).from(table).where(where);
  return { count: row.count, total: roundPeso(row.total) };
}

export async function spentByCategory(month: string) {
  const rows = await expensesDb.select({ id: expenses.categoryId, total: sql<number>`sum(${expenses.amount})` }).from(expenses).where(and(gte(expenses.date, `${month}-01`), lte(expenses.date, `${month}-31`))).groupBy(expenses.categoryId);
  return new Map(rows.map((r) => [r.id, roundPeso(r.total)]));
}

// the money that came in and went out in each month, with the last day that has any
export async function moneyByMonth(from: string, to: string) {
  const load = (table: typeof expenses) => {
    const month = sql<string>`substr(${table.date}, 1, 7)`;
    return expensesDb.select({ month, total: sql<number>`sum(${table.amount})`, last: sql<string>`max(${table.date})` }).from(table).where(and(gte(table.date, from), lte(table.date, to))).groupBy(month);
  };
  const [earned, spent] = await Promise.all([load(incomeTable), load(expenses)]);
  return [...new Set([...earned, ...spent].map((r) => r.month))].sort().map((month) => {
    const [plus, minus] = [earned, spent].map((rows) => rows.find((r) => r.month === month));
    return { month, earned: roundPeso(plus?.total ?? 0), spent: roundPeso(minus?.total ?? 0), last: [plus?.last ?? "", minus?.last ?? ""].sort()[1] };
  });
}
