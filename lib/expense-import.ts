import { count } from "drizzle-orm";
import { isMonth, limitIn } from "./budget.ts";
import { parseCsv } from "./csv.ts";
import { expenseCategories, expenses, income, incomeCategories, limits, tagColors } from "./expense-schema.ts";
import type { expensesDb } from "./expenses-db.ts";
import { parsePeso } from "./format.ts";

type Db = typeof expensesDb;
type Row = { date: string | null; name: string; amount: number; category: string };

// the categories and colors from Notion, in the order of the budget
const startCategories: [string, (typeof tagColors)[number]][] = [
  ["Food", "red"], ["Personal", "pink"], ["Home", "yellow"], ["Technology", "purple"], ["Transportation", "gray"], ["Family Support", "plain"], ["Health", "red"],
  ["Grocery", "green"], ["Entertainment", "blue"], ["Hygiene", "brown"], ["Dating", "pink"], ["Shopping", "brown"], ["Gift", "blue"], ["Fitness", "orange"],
  ["Work", "gray"], ["Birthday", "gray"], ["Learning", "orange"], ["Organization", "green"], ["Debt", "plain"], ["Book", "orange"], ["Academic", "pink"],
];

export async function addStartCategories(db: Db) {
  if (await db.$count(expenseCategories)) return 0;
  await db.insert(expenseCategories).values(startCategories.map(([name, color], sortOrder) => ({ name, color, icon: name === "Academic" ? "Book" : name, sortOrder })));
  return startCategories.length;
}

// "November 11, 2021" as 2021-11-11
function notionDate(text: string) {
  const date = new Date(`${text} UTC`);
  if (isNaN(date.getTime())) throw new Error(`Unknown date: ${text}`);
  return date.toISOString().slice(0, 10);
}

function readTable(file: string) {
  const [names, ...rows] = parseCsv(file);
  return rows.map((row) => Object.fromEntries(names.map((name, i) => [name, (row[i] ?? "").trim()])));
}

// the column with the name is Expense, or Work in the table of earnings. An expense counts once, so only the first of several categories is kept. Rows without a name or an amount are skipped
export function readExpenses(file: string, column = "Expense") {
  const rows: Row[] = [];
  const skipped: string[] = [];
  let severalCategories = 0;
  for (const row of readTable(file)) {
    const amount = parsePeso(row.Amount);
    const [category] = row.Category.split(",");
    if (!row[column] || !row.Amount || !category || !Number.isFinite(amount)) { skipped.push(row[column] || "(empty row)"); continue; }
    if (row.Category.includes(",")) severalCategories++;
    rows.push({ date: row.Date ? notionDate(row.Date) : null, name: row[column].replace(/\s+/g, " "), amount, category: category.trim() });
  }
  return { rows, skipped, severalCategories };
}

// adds only what is not in the database yet, so a newer export can be imported again
export async function importExpenses(db: Db, rows: Row[], isIncome = false) {
  const table = isIncome ? (income as unknown as typeof expenses) : expenses;
  const ids = new Map((isIncome ? await db.select().from(incomeCategories) : await db.select().from(expenseCategories)).map((c) => [c.name, c.id]));
  const unknown = [...new Set(rows.map((r) => r.category))].filter((name) => !ids.has(name));
  if (unknown.length) throw new Error(`These categories are not in the app yet: ${unknown.join(", ")}`);

  const key = (e: { date: string | null; name: string; amount: number; categoryId: number }) => JSON.stringify([e.date, e.name, e.amount, e.categoryId]);
  const saved = new Map<string, number>();
  for (const e of await db.select().from(table)) saved.set(key(e), (saved.get(key(e)) ?? 0) + 1);
  // two equal rows are two expenses, such as two rides on one day
  const added = rows.map(({ category, ...row }) => ({ ...row, categoryId: ids.get(category)! })).filter((row) => {
    const left = saved.get(key(row)) ?? 0;
    saved.set(key(row), left - 1);
    return left <= 0;
  });

  await db.transaction(async (tx) => {
    for (let i = 0; i < added.length; i += 500) await tx.insert(table).values(added.slice(i, i + 500));
  });
  const [{ total }] = await db.select({ total: count() }).from(table);
  return { added: added.length, total };
}

// the limits of the Budget Tracker start in the given month, or in the month of each row when the file has a Month column.
// Limits that were set before stay, and a limit that is the same as before needs no row of its own
export async function importLimits(db: Db, file: string, month = "") {
  const ids = new Map((await db.select().from(expenseCategories)).map((c) => [c.name, c.id]));
  const saved = await db.select().from(limits);
  const rows = readTable(file).filter((row) => ids.has(row.Category)).map((row) => ({ categoryId: ids.get(row.Category)!, month: row.Month || month, amount: parsePeso(row.Limit) })).sort((a, b) => a.month.localeCompare(b.month));
  if (rows.some((row) => !isMonth(row.month))) throw new Error("Give the month in which the limits start, such as 2027-01.");
  let added = 0;
  for (const row of rows) {
    const { now } = limitIn(saved, row.categoryId, row.month);
    if (now?.month === row.month || now?.amount === row.amount) continue;
    saved.push(...await db.insert(limits).values(row).returning());
    added++;
  }
  return added;
}
