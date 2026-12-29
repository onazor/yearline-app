import { drizzle } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";
import { expect, test } from "vitest";
import { budgetRows, budgetTotal, isMonth, type Category } from "../lib/budget.ts";
import { categoryIcons } from "../lib/category-icons.ts";
import { parseCsv, toCsv } from "../lib/csv.ts";
import { addStartCategories, importExpenses, importLimits, readExpenses } from "../lib/expense-import.ts";
import * as schema from "../lib/expense-schema.ts";
import { budgetColumns, expenseColumns, filterBudget, filterQuery, filterText, monthFilter, onlyMonth, periodDates, readFilters, startFilters, type Filter } from "../lib/filters.ts";
import { parsePeso, peso } from "../lib/format.ts";

const file = `\ufeffExpense,Amount,Category,Category Link,Date
Jeep,₱13.00,Transportation,,"January 2, 2027"
Jeep,₱13.00,Transportation,,"January 2, 2027"
"Lunch, ""big"" ","₱1,260.50","Food, Dating",,"January 31, 2027"
,,,,
No amount,,Food,,"January 3, 2027"
No date,₱5.00,Home,,
`;

async function newDb() {
  const db = drizzle({ connection: "file::memory:?cache=shared", schema });
  await migrate(db, { migrationsFolder: "drizzle-expenses" });
  await db.delete(schema.limits); await db.delete(schema.expenses); await db.delete(schema.expenseCategories);
  await addStartCategories(db);
  return db;
}

test("reads back what was written as CSV", () => {
  const rows = [["a", 'b "c", d', ""], ["1", "line 1\nline 2", "3"], ["", "x", ""]];
  expect(parseCsv(toCsv(rows))).toEqual(rows);
  expect(parseCsv("a,b\n1,")).toEqual([["a", "b"], ["1", ""]]);
});

test("reads the export of Notion", () => {
  const { rows, skipped, severalCategories } = readExpenses(file);
  expect(rows).toEqual([
    { date: "2027-01-02", name: "Jeep", amount: 13, category: "Transportation" },
    { date: "2027-01-02", name: "Jeep", amount: 13, category: "Transportation" },
    { date: "2027-01-31", name: 'Lunch, "big"', amount: 1260.5, category: "Food" },
    { date: null, name: "No date", amount: 5, category: "Home" },
  ]);
  expect(skipped).toEqual(["(empty row)", "No amount"]);
  expect(severalCategories).toBe(1);
});

test("a second import adds only what is new, and equal rows count separately", async () => {
  const db = await newDb();
  const { rows } = readExpenses(file);
  expect(await importExpenses(db, rows)).toEqual({ added: 4, total: 4 });
  expect(await importExpenses(db, rows)).toEqual({ added: 0, total: 4 });
  expect(await importExpenses(db, [...rows, rows[0]])).toEqual({ added: 1, total: 5 });
  await expect(importExpenses(db, [{ ...rows[0], category: "Pets" }])).rejects.toThrow("Pets");

  const budget = "Category,Limit\nFood,\"₱5,000.00\"\nJob,₱0.00\n";
  expect(await importLimits(db, budget, "2027-01")).toBe(1);
  expect(await importLimits(db, budget, "2027-01")).toBe(0);

  // one file with several months, and only changes are saved
  const months = "Month,Category,Limit\n2026-03,Food,3000\n2026-01,Food,4000\n2026-02,Food,4000\n";
  expect(await importLimits(db, months)).toBe(2);
  expect((await db.select().from(schema.limits)).map((l) => `${l.month} ${l.amount}`).sort()).toEqual(["2026-01 4000", "2026-03 3000", "2027-01 5000"]);
  await expect(importLimits(db, budget)).rejects.toThrow("month");
});

test("a limit applies until the next one, and no limit is not the same as 0", () => {
  const categories: Category[] = ["Technology", "Shopping", "Debt"].map((name, i) => ({ id: i + 1, name, color: "gray", icon: "Label", sortOrder: i }));
  const limits = [{ categoryId: 1, month: "2027-07", amount: 2400 }, { categoryId: 1, month: "2027-01", amount: 15000 }, { categoryId: 2, month: "2027-01", amount: 0 }];
  const inMonth = (month: string, spent: [number, number][]) => budgetRows(categories, limits, new Map(spent), month);

  expect(inMonth("2026-12", [[1, 50]]).map((r) => [r.limit, r.balance, r.status])).toEqual([[null, null, "No limit"], [null, null, "No limit"], [null, null, "No limit"]]);
  const june = inMonth("2027-06", [[1, 15000], [2, 0.1]]);
  expect(june.map((r) => [r.limit, r.balance, r.status])).toEqual([[15000, 0, "Okay"], [0, -0.1, "Over"], [null, null, "No limit"]]);
  expect(june[0].next).toMatchObject({ month: "2027-07", amount: 2400 });
  expect(budgetTotal(june)).toEqual({ limit: 15000, spent: 15000.1, balance: -0.1 });
  expect(inMonth("2028-01", [])[0].limit).toBe(2400);
  expect(budgetTotal(inMonth("2026-12", [[3, 20]]))).toEqual({ limit: null, spent: 20, balance: null });
});

test("months and pesos", () => {
  expect(["2027-01", "2027-13", "2027-1", "2027"].map(isMonth)).toEqual([true, false, false, false]);
  expect([peso(1260), peso(-0.5), parsePeso("₱ 1,260.50"), parsePeso("-₱1,000"), parsePeso("80%")]).toEqual(["₱1,260.00", "-₱0.50", 1260.5, -1000, 80]);
});

const filter = (text: string) => readFilters(new URLSearchParams([["filter", text]]), expenseColumns)!.filters[0];

test("filters are read from the address and written back", () => {
  const set = { filters: [filter("date.between.2027-01-01~2027-01-31"), filter("expense.contains.St. Luke's & co")], any: true };
  expect(set.filters[1].value).toBe("St. Luke's & co");
  expect(readFilters(new URLSearchParams(filterQuery(set)), expenseColumns)).toEqual(set);
  // no filters at all is different from an address that says nothing about them
  expect(readFilters(new URLSearchParams(filterQuery({ filters: [], any: false })), expenseColumns)).toEqual({ filters: [], any: false });
  expect(readFilters(new URLSearchParams("sort=newest"), expenseColumns)).toBeNull();
  expect(readFilters(new URLSearchParams("filter=price.is.5&filter=amount.toString.5&filter=amount"), expenseColumns)).toEqual({ filters: [], any: false });
});

test("periods of the date filter", () => {
  const dates = (value: string, now = "2027-01-15") => Object.values(periodDates(value, now) ?? {}).join(" ");
  expect(dates("this-week")).toBe("2027-01-11 2027-01-17");
  expect(dates("last-week", "2027-01-04")).toBe("2026-12-28 2027-01-03");
  expect(dates("last-month")).toBe("2026-12-01 2026-12-31");
  expect(dates("last-year")).toBe("2026-01-01 2026-12-31");
  expect(dates("2028-02")).toBe("2028-02-01 2028-02-29");
  expect(dates("2027-13")).toBe("");
  expect(onlyMonth(startFilters, "2027-01-15")).toBe("2027-01");
  expect(onlyMonth(monthFilter("2026-12"), "2027-01-15")).toBe("2026-12");
  // an empty filter does nothing, and a real one makes the month incomplete
  expect(onlyMonth({ filters: [...startFilters.filters, filter("amount.above.")], any: false }, "2027-01-15")).toBe("2027-01");
  expect(onlyMonth({ filters: [...startFilters.filters, filter("amount.above.5")], any: false }, "2027-01-15")).toBeNull();
  expect(onlyMonth(monthFilter("2026"), "2027-01-15")).toBeNull();
});

test("the text of a filter", () => {
  const categories: Category[] = [{ id: 1, name: "Food", color: "red", icon: "Food", sortOrder: 0 }, { id: 2, name: "Home", color: "yellow", icon: "Home", sortOrder: 1 }];
  const texts = ["date.in.2026-12", "date.before.2027-01-05", "date.empty.", "amount.least.1,000", "amount.above.", "expense.contains.grab", "expense.not.Grab", "category.is.1,2", "category.not.2"].map((t) => filterText(filter(t), categories));
  expect(texts).toEqual(["Date: December 2026", "Date is before Jan 5, 2027", "Date is empty", "Amount ≥ ₱1,000.00", "Amount", "Expense: grab", "Expense is not Grab", "Category: Food +1", "Category is not Home"]);
});

test("each filter finds the right expenses", async () => {
  process.env.EXPENSES_DATABASE_URL = "file::memory:";
  const { matching } = await import("../lib/expenses.ts");
  const db = await newDb();
  await db.insert(schema.expenses).values([
    { date: "2026-12-31", name: "Grab", amount: 100, categoryId: 5 },
    { date: "2027-01-01", name: "GrabFood", amount: 250.5, categoryId: 1 },
    { date: "2027-01-15", name: "100% juice", amount: 60, categoryId: 1 },
    { date: null, name: "Lamp", amount: 400, categoryId: 3 },
  ]);
  const find = async (texts: string[], any = false) => (await db.select().from(schema.expenses).where(matching({ filters: texts.map(filter) as Filter[], any }, "2027-01-15"))).map((e) => e.name).join(", ");
  expect(await find([])).toBe("Grab, GrabFood, 100% juice, Lamp");
  expect(await find(["date.in.this-month"])).toBe("GrabFood, 100% juice");
  expect(await find(["date.on.2027-01-01"])).toBe("GrabFood");
  expect(await find(["date.before.2027-01-01"])).toBe("Grab");
  expect(await find(["date.after.2027-01-01"])).toBe("100% juice");
  expect(await find(["date.until.2027-01-01"])).toBe("Grab, GrabFood");
  expect(await find(["date.from.2027-01-01"])).toBe("GrabFood, 100% juice");
  expect(await find(["date.between.2026-12-31~2027-01-01"])).toBe("Grab, GrabFood");
  expect(await find(["date.empty."])).toBe("Lamp");
  expect(await find(["expense.contains.GRAB"])).toBe("Grab, GrabFood");
  expect(await find(["expense.contains.%"])).toBe("100% juice");
  expect(await find(["expense.without.grab"])).toBe("100% juice, Lamp");
  expect(await find(["expense.is.grab"])).toBe("Grab");
  expect(await find(["expense.not.grab"])).toBe("GrabFood, 100% juice, Lamp");
  expect(await find(["expense.starts.grab"])).toBe("Grab, GrabFood");
  expect(await find(["expense.ends.food"])).toBe("GrabFood");
  expect(await find(["amount.is.250.50"])).toBe("GrabFood");
  expect(await find(["amount.not.100"])).toBe("GrabFood, 100% juice, Lamp");
  expect(await find(["amount.above.100", "amount.below.400"])).toBe("GrabFood");
  expect(await find(["amount.least.250.5"])).toBe("GrabFood, Lamp");
  expect(await find(["amount.most.100"])).toBe("Grab, 100% juice");
  expect(await find(["category.is.1,3"])).toBe("GrabFood, 100% juice, Lamp");
  expect(await find(["category.not.1"])).toBe("Grab, Lamp");
  // a filter without a value does nothing, also when any filter may match
  expect(await find(["amount.above.", "category.is.3", "expense.is.grab"], true)).toBe("Grab, Lamp");
});

test("every category starts with an icon from the list", async () => {
  const db = await newDb();
  for (const { icon } of await db.select().from(schema.expenseCategories)) expect(Object.keys(categoryIcons)).toContain(icon);
});

test("filters of the budget", () => {
  const categories: Category[] = ["Food", "Home", "Gift", "Work", "Debt"].map((name, i) => ({ id: i + 1, name, color: "gray", icon: "Label", sortOrder: i }));
  const limits = [[1, 5000], [2, 6000], [3, 0], [4, 0]].map(([categoryId, amount]) => ({ categoryId, month: "2027-01", amount }));
  const rows = budgetRows(categories, limits, new Map([[1, 8000], [2, 3000], [3, 900]]), "2027-01");
  const read = (texts: string[]) => readFilters(new URLSearchParams(texts.map((t) => ["filter", t])), budgetColumns)!.filters;
  const find = (texts: string[], any = false) => filterBudget(rows, { filters: read(texts), any }).map((r) => r.category.name).join(", ");
  expect(find(["status.is.Over"])).toBe("Food, Gift");
  expect(find(["status.not.Over,No limit"])).toBe("Home, Work");
  expect(find(["category.is.1,5"])).toBe("Food, Debt");
  expect(find(["limit.least.5,000"])).toBe("Food, Home");
  expect(find(["limit.empty."])).toBe("Debt");
  expect(find(["limit.not.0"])).toBe("Food, Home, Debt");
  expect(find(["spent.is.0"])).toBe("Work, Debt");
  expect(find(["used.most.50%"])).toBe("Home, Work");
  // spending without a plan is over every share
  expect(find(["used.above.100"])).toBe("Food, Gift");
  expect(find(["balance.below.-1,000"])).toBe("Food");
  expect(find(["balance.below.-1,000", "status.is.No limit"], true)).toBe("Food, Debt");
  expect(find(["balance.below.-1,000", "status.is.No limit"])).toBe("");
  expect(find(["spent.above.", "status.is."])).toBe("Food, Home, Gift, Work, Debt");
  // each table has its own columns
  expect(read(["amount.above.5"])).toEqual([]);
  expect(read(["used.above.80", "balance.below.-500", "limit.empty.", "status.is.Over,No limit"]).map((f) => filterText(f, categories))).toEqual(["Used > 80%", "Balance < -₱500.00", "Limit is not set", "Status: Over +1"]);
});
