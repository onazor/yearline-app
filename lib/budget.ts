import type { expenseCategories, limits } from "./expense-schema.ts";

export type Category = typeof expenseCategories.$inferSelect;
export type Limit = Omit<typeof limits.$inferSelect, "id">;

export const isMonth = (text: string) => /^20\d\d-(0[1-9]|1[0-2])$/.test(text);

export const monthsOf = (year: number) => Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, "0")}`);

// centavos can end up as 0.30000000000000004 when they are added
export const roundPeso = (amount: number) => Math.round(amount * 100) / 100;

// the limit of one category in a month is the last one that started by then
export function limitIn(limits: Limit[], categoryId: number, month: string) {
  const own = limits.filter((l) => l.categoryId === categoryId).sort((a, b) => a.month.localeCompare(b.month));
  return { now: own.findLast((l) => l.month <= month), next: own.find((l) => l.month > month) };
}

// one row for each category, a category without a limit has no balance
export function budgetRows(categories: Category[], limits: Limit[], spent: Map<number, number>, month: string) {
  return categories.map((category) => {
    const { now, next } = limitIn(limits, category.id, month);
    const total = spent.get(category.id) ?? 0;
    const balance = now ? roundPeso(now.amount - total) : null;
    return { category, limit: now?.amount ?? null, next, spent: total, balance, status: balance === null ? "No limit" : balance < 0 ? "Over" : "Okay" };
  });
}

export function budgetTotal(rows: ReturnType<typeof budgetRows>) {
  const sum = (values: number[]) => roundPeso(values.reduce((a, b) => a + b, 0));
  const hasLimit = rows.some((r) => r.limit !== null);
  const limit = sum(rows.map((r) => r.limit ?? 0));
  const spent = sum(rows.map((r) => r.spent));
  return { limit: hasLimit ? limit : null, spent, balance: hasLimit ? roundPeso(limit - spent) : null };
}
