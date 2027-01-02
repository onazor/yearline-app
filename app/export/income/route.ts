import { asc, eq } from "drizzle-orm";
import { requireLogin } from "@/lib/auth";
import { toCsv } from "@/lib/csv";
import { income, incomeCategories } from "@/lib/expense-schema";
import { expensesDb } from "@/lib/expenses-db";
import { today } from "@/lib/progress";

export async function GET() {
  await requireLogin();
  const rows = await expensesDb.select().from(income).innerJoin(incomeCategories, eq(income.categoryId, incomeCategories.id)).orderBy(asc(income.date), asc(income.id));
  const csv = toCsv([["Date", "Work", "Amount", "Category"], ...rows.map((r) => [r.income.date, r.income.name, r.income.amount, r.income_categories.name])]);
  // the first character tells Excel that the file is UTF-8, so letters like ñ are correct
  return new Response("\ufeff" + csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="yearline-income-${today()}.csv"`, "Cache-Control": "no-store" } });
}
