import { requireLogin } from "@/lib/auth";
import { db } from "@/lib/db";
import { expenseCategories, expenses, income, incomeCategories, limits } from "@/lib/expense-schema";
import { expensesDb } from "@/lib/expenses-db";
import { today } from "@/lib/progress";
import { foodEntries, foodHabits, foodTargets, goals, jobs, logs, profile, reviews, steps, targets } from "@/lib/schema";

export async function GET() {
  await requireLogin();
  const data = { exportedOn: today(), goals: await db.select().from(goals), targets: await db.select().from(targets), steps: await db.select().from(steps), logs: await db.select().from(logs), reviews: await db.select().from(reviews), expenseCategories: await expensesDb.select().from(expenseCategories), expenses: await expensesDb.select().from(expenses), limits: await expensesDb.select().from(limits), incomeCategories: await expensesDb.select().from(incomeCategories), income: await expensesDb.select().from(income), foodEntries: await db.select().from(foodEntries), foodTargets: await db.select().from(foodTargets), foodHabits: await db.select().from(foodHabits), profile: await db.select().from(profile), jobs: await db.select().from(jobs) };
  return new Response(JSON.stringify(data, null, 2), { headers: { "Content-Type": "application/json", "Content-Disposition": `attachment; filename="yearline-${today()}.json"`, "Cache-Control": "no-store" } });
}
