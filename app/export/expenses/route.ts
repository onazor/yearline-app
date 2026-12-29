import { asc, eq } from "drizzle-orm";
import { requireLogin } from "@/lib/auth";
import { toCsv } from "@/lib/csv";
import { expenseCategories, expenses } from "@/lib/expense-schema";
import { expensesDb } from "@/lib/expenses-db";
import { today } from "@/lib/progress";

export async function GET() {
  await requireLogin();
  const rows = await expensesDb.select().from(expenses).innerJoin(expenseCategories, eq(expenses.categoryId, expenseCategories.id)).orderBy(asc(expenses.date), asc(expenses.id));
  const csv = toCsv([["Date", "Expense", "Amount", "Category"], ...rows.map((r) => [r.expenses.date, r.expenses.name, r.expenses.amount, r.categories.name])]);
  // the first character tells Excel that the file is UTF-8, so letters like ñ are correct
  return new Response("\ufeff" + csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="yearline-expenses-${today()}.csv"`, "Cache-Control": "no-store" } });
}
