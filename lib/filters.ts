import type { budgetRows, Category } from "./budget.ts";
import { formatDate, parsePeso, peso } from "./format.ts";
import { addDays, isDate, periodStart } from "./progress.ts";

// the filters of the expense and budget tables, saved in the URL as "amount.above.500"

const compare = { is: "=", not: "≠", above: ">", below: "<", least: "≥", most: "≤" } as const;
const compareOrEmpty = { ...compare, empty: "is not set" } as const;
const choose = { is: "is", not: "is not" } as const;

export const operators = {
  date: { in: "is in", on: "is", before: "is before", after: "is after", until: "is on or before", from: "is on or after", between: "is between", empty: "is empty" },
  expense: { contains: "contains", without: "does not contain", is: "is", not: "is not", starts: "starts with", ends: "ends with" },
  amount: compare,
  category: choose,
  limit: compareOrEmpty,
  spent: compare,
  used: compareOrEmpty,
  balance: compareOrEmpty,
  status: choose,
} as const;
export type Property = keyof typeof operators;
export const expenseColumns: Property[] = ["date", "expense", "amount", "category"];
export const budgetColumns: Property[] = ["category", "limit", "spent", "used", "balance", "status"];
export const statuses = ["Okay", "Over", "No limit"];
export const propertyNames: Record<Property, string> = { date: "Date", expense: "Expense", amount: "Amount", category: "Category", limit: "Limit", spent: "Spent", used: "Used", balance: "Balance", status: "Status" };

// the value of "is in" can also be a month, such as 2027-01, or a year
export const periods = { today: "Today", "this-week": "This week", "last-week": "Last week", "this-month": "This month", "last-month": "Last month", "this-year": "This year", "last-year": "Last year" } as const;

// "between" has two dates in its value, a category filter has the ids of its categories, and a status filter has its statuses
export type Filter = { property: Property; operator: string; value: string };
export type FilterSet = { filters: Filter[]; any: boolean };

export const startFilters: FilterSet = { filters: [{ property: "date", operator: "in", value: "this-month" }], any: false };
export const noFilters: FilterSet = { filters: [], any: false };
export const monthFilter = (month: string): FilterSet => ({ filters: [{ property: "date", operator: "in", value: month }], any: false });

// no filters at all is written as "none", because an address without filters shows the last ones used
export const filterQuery = ({ filters, any }: FilterSet): [string, string][] => [...(filters.length ? filters.map((f): [string, string] => ["filter", `${f.property}.${f.operator}.${f.value}`]) : [["filter", "none"] as [string, string]]), ...(any ? [["match", "any"] as [string, string]] : [])];

// the filters in the query of a page
export const toSearchParams = (query: Record<string, string | string[] | undefined>) => new URLSearchParams([...[query.filter ?? []].flat().map((f) => ["filter", f]), ...(query.match === "any" ? [["match", "any"]] : [])]);

export function readFilters(query: URLSearchParams, columns: Property[]): FilterSet | null {
  const texts = query.getAll("filter");
  if (!texts.length) return null;
  const filters = texts.map((text) => {
    const [property, operator, ...value] = text.split(".");
    return { property: property as Property, operator, value: value.join(".") };
  }).filter((f) => columns.includes(f.property) && Object.hasOwn(operators[f.property], f.operator));
  return { filters: filters.slice(0, 20), any: query.get("match") === "any" };
}

const lastDay = (month: string) => addDays(`${addDays(`${month}-28`, 4).slice(0, 7)}-01`, -1);

// the first and last day of "is in", or null when nothing was chosen yet
export function periodDates(value: string, today: string) {
  const [month, year] = [today.slice(0, 7), Number(today.slice(0, 4))];
  const week = periodStart(today, "week");
  if (value === "today") return { from: today, to: today };
  if (value === "this-week") return { from: week, to: addDays(week, 6) };
  if (value === "last-week") return { from: addDays(week, -7), to: addDays(week, -1) };
  const period = value === "this-month" ? month : value === "last-month" ? addDays(`${month}-01`, -1).slice(0, 7) : value === "this-year" ? String(year) : value === "last-year" ? String(year - 1) : value;
  if (/^20\d\d$/.test(period)) return { from: `${period}-01-01`, to: `${period}-12-31` };
  return /^20\d\d-(0[1-9]|1[0-2])$/.test(period) ? { from: `${period}-01`, to: lastDay(period) } : null;
}

// a filter without a value yet does nothing, as in Notion
export function isReady({ property, operator, value }: Filter) {
  if (property === "date") return operator === "empty" || (operator === "in" ? !!periodDates(value, "2027-01-01") : operator === "between" ? value.split("~").length === 2 && value.split("~").every(isDate) : isDate(value));
  if (property === "category") return /^\d+(,\d+)*$/.test(value);
  if (property === "status") return value !== "" && value.split(",").every((status) => statuses.includes(status));
  if (property === "expense") return value.trim() !== "";
  return operator === "empty" || (value.trim() !== "" && Number.isFinite(parsePeso(value)));
}

// the month (YYYY-MM) when the only filter is one month, which can then be compared with its limit
export function onlyMonth({ filters }: FilterSet, today: string) {
  const [first, ...others] = filters.filter(isReady);
  const dates = first?.property === "date" && first.operator === "in" && !others.length ? periodDates(first.value, today) : null;
  return dates && dates.from.endsWith("-01") && dates.to === lastDay(dates.from.slice(0, 7)) ? dates.from.slice(0, 7) : null;
}

const day = (date: string) => formatDate(date, { month: "short", day: "numeric", year: "numeric" });

// "This month", "December 2026", or "2026"
export const periodText = (value: string) => periods[value as keyof typeof periods] ?? (value.length === 7 ? formatDate(`${value}-01`, { month: "long", year: "numeric" }) : value);

// what the button of a filter says, such as "Amount > ₱500.00"
export function filterText(filter: Filter, categories: Category[]) {
  const { property, operator, value } = filter;
  const name = propertyNames[property];
  if (!isReady(filter)) return name;
  const words = (operators[property] as Record<string, string>)[operator];
  if (property === "date") return operator === "empty" ? "Date is empty" : operator === "in" ? `Date: ${periodText(value)}` : operator === "on" ? `Date: ${day(value)}` : operator === "between" ? `Date: ${value.split("~").map(day).join(" to ")}` : `Date ${words} ${day(value)}`;
  if (property === "expense") return operator === "contains" ? `Expense: ${value}` : `Expense ${words} ${value}`;
  if (property !== "category" && property !== "status") return operator === "empty" ? `${name} ${words}` : `${name} ${words} ${property === "used" ? `${parsePeso(value)}%` : peso(parsePeso(value))}`;
  const names = value.split(",").map((id) => (property === "status" ? id : categories.find((c) => c.id === Number(id))?.name ?? "Deleted"));
  return `${name}${operator === "not" ? " is not" : ":"} ${names[0]}${names.length > 1 ? ` +${names.length - 1}` : ""}`;
}

type BudgetRow = ReturnType<typeof budgetRows>[number];

// the share of the limit in percent, as shown in the table. Any spending without a plan is more than every share
export const usedShare = ({ limit, spent }: BudgetRow) => (limit === null ? null : limit > 0 ? Math.round((spent / limit) * 100) : spent > 0 ? Infinity : 0);

function rowMatches(row: BudgetRow, { property, operator, value }: Filter) {
  if (property === "category" || property === "status") return value.split(",").includes(property === "status" ? row.status : String(row.category.id)) === (operator === "is");
  const number = property === "limit" ? row.limit : property === "spent" ? row.spent : property === "used" ? usedShare(row) : row.balance;
  if (operator === "empty") return number === null;
  // a limit that is not set is different from every number
  if (number === null) return operator === "not";
  const wanted = parsePeso(value);
  return operator === "is" ? number === wanted : operator === "not" ? number !== wanted : operator === "above" ? number > wanted : operator === "below" ? number < wanted : operator === "least" ? number >= wanted : number <= wanted;
}

export function filterBudget(rows: BudgetRow[], { filters, any }: FilterSet) {
  const ready = filters.filter(isReady);
  if (!ready.length) return rows;
  return rows.filter((row) => (any ? ready.some((f) => rowMatches(row, f)) : ready.every((f) => rowMatches(row, f))));
}
