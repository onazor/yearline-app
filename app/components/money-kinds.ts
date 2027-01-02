import { deleteExpense, saveExpense } from "@/app/expenses/actions";
import { deleteIncome, saveIncome } from "@/app/income/actions";

// the words and actions of the two tables with money, which work the same way
export const moneyKinds = {
  expense: { title: "Expenses", path: "/expenses", one: "expense", many: "expenses", column: "Expense", newRow: "new expense", add: "Add an expense", groupTotal: "Day total", save: saveExpense, remove: deleteExpense },
  income: { title: "Income", path: "/income", one: "entry", many: "entries", column: "Work", newRow: "new income", add: "Add income", groupTotal: "Month total", save: saveIncome, remove: deleteIncome },
};
export type MoneyKind = keyof typeof moneyKinds;
