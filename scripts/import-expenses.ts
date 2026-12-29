// node scripts/import-expenses.ts expenses.csv [budget.csv 2027-01]
import { readFileSync } from "node:fs";
import { isMonth } from "../lib/budget.ts";
import { addStartCategories, importExpenses, importLimits, readExpenses } from "../lib/expense-import.ts";
import { expensesDb } from "../lib/expenses-db.ts";

const [file, budgetFile, month] = process.argv.slice(2);
if (!file || (budgetFile && !isMonth(month ?? ""))) throw new Error("Use: node scripts/import-expenses.ts expenses.csv [budget.csv 2027-01]");

await addStartCategories(expensesDb);
const { rows, skipped, severalCategories } = readExpenses(readFileSync(file, "utf8"));
const { added, total } = await importExpenses(expensesDb, rows);
console.log(`Added ${added} expenses, there are now ${total}. ${rows.length - added} were there already.`);
console.log(`Skipped ${skipped.length} rows without a name or an amount. Kept the first category of ${severalCategories} rows with several.`);
if (budgetFile) console.log(`Added ${await importLimits(expensesDb, readFileSync(budgetFile, "utf8"), month)} limits from ${month}.`);
