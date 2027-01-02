// node scripts/import-income.ts earnings.csv
import { readFileSync } from "node:fs";
import { importExpenses, readExpenses } from "../lib/expense-import.ts";
import { expensesDb } from "../lib/expenses-db.ts";

const [file] = process.argv.slice(2);
if (!file) throw new Error("Use: node scripts/import-income.ts earnings.csv");

const { rows, skipped } = readExpenses(readFileSync(file, "utf8"), "Work");
const { added, total } = await importExpenses(expensesDb, rows, true);
console.log(`Added ${added} rows of income, there are now ${total}. ${rows.length - added} were there already. Skipped ${skipped.length} without a name or an amount.`);
