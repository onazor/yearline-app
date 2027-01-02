import { itemName } from "./food.ts";
import { peso } from "./format.ts";

// a repeating goal can count by itself from other sections. goals.source is "food:Fruit", "expenses:3" with the id of a category, "savings:all" for income minus expenses, or empty

export function readSource(source: string | null) {
  if (source === "savings:all") return { kind: "savings" as const };
  const [, kind, value] = source?.match(/^(food|expenses):(.+)$/) ?? [];
  if (kind === "food") return { kind: "food" as const, item: value };
  return kind && /^\d+$/.test(value) ? { kind: "expenses" as const, categoryId: Number(value) } : null;
}
export type Source = NonNullable<ReturnType<typeof readSource>>;

export const sourceNames = { food: "Food log", expenses: "Expenses", savings: "Income minus expenses" };
export const sourcePages = { food: "/food", expenses: "/expenses", savings: "/income" };
// what the goal counts, such as "Food log, Fruit"
export const sourceText = (source: Source, categories: { id: number; name: string }[]) => source.kind === "savings" ? sourceNames.savings : `${sourceNames[source.kind]}, ${source.kind === "food" ? itemName(source.item) : categories.find((c) => c.id === source.categoryId)?.name ?? "a category that is not there now"}`;

type Entry = { id: number; date: string; name: string; amount: number };
export type LinkedLog = { id: number; date: string; amount: number; note: string };

// a goal in PHP adds up the amounts. All others count days, and a day with a log of its own does not count twice. The ids are negative, because these logs are not in the database
export function linkedLogs(unit: string | null, entries: Entry[], ownDates: string[]): LinkedLog[] {
  if (unit === "PHP") return entries.map((e) => ({ id: -e.id, date: e.date, amount: e.amount, note: e.name }));
  const days = Map.groupBy(entries.filter((e) => !ownDates.includes(e.date)), (e) => e.date);
  return [...days].map(([date, list]) => ({ id: -list[0].id, date, amount: 1, note: [...new Set(list.map((e) => e.name))].join(", ") }));
}

// what is left of the income of each month, which can be less than 0. A month with a log of its own does not count twice
export function savingsLogs(months: { month: string; earned: number; spent: number; last: string }[], ownDates: string[]): LinkedLog[] {
  return months.filter(({ month }) => !ownDates.some((date) => date.startsWith(month))).map(({ month, earned, spent, last }) => ({ id: -Number(month.replace("-", "")), date: last, amount: Math.round((earned - spent) * 100) / 100, note: `${peso(earned)} earned, ${peso(spent)} spent` }));
}
