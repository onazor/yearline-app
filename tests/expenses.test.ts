import { drizzle } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";
import { expect, test } from "vitest";
import { budgetRows, budgetTotal, isMonth, type Category } from "../lib/budget.ts";
import { parseCsv, toCsv } from "../lib/csv.ts";
import { addStartCategories, importExpenses, importLimits, readExpenses } from "../lib/expense-import.ts";
import * as schema from "../lib/expense-schema.ts";
import { peso, shortPeso } from "../lib/format.ts";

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
});

test("a limit applies until the next one, and no limit is not the same as 0", () => {
  const categories: Category[] = ["Technology", "Shopping", "Debt"].map((name, i) => ({ id: i + 1, name, color: "gray", sortOrder: i }));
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
  expect([peso(1260), peso(-0.5), shortPeso(0), shortPeso(1260), shortPeso(50954)]).toEqual(["₱1,260.00", "-₱0.50", "₱0", "₱1.3K", "₱51K"]);
});
