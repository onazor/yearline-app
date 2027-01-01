import { and, asc, eq, gte, lte, sql } from "drizzle-orm";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Wrapped } from "@/app/components/Wrapped";
import { requireLogin } from "@/lib/auth";
import { db } from "@/lib/db";
import { expenseCategories, expenses } from "@/lib/expense-schema";
import { expensesDb } from "@/lib/expenses-db";
import { countsPlaces, findGoals, statusText } from "@/lib/goals";
import { today } from "@/lib/progress";
import { foodEntries, goals, jobs } from "@/lib/schema";
import { wrappedFacts, wrappedIsOut } from "@/lib/wrapped";

export async function generateMetadata({ params }: PageProps<"/[year]/wrapped">): Promise<Metadata> {
  return { title: `${(await params).year} Wrapped` };
}

// the year as a story to tap through
export default async function WrappedPage({ params }: PageProps<"/[year]/wrapped">) {
  await requireLogin();
  const { year } = await params;
  const now = today();
  if (!/^20\d\d$/.test(year) || !wrappedIsOut(Number(year), now)) notFound();
  const last = now < `${year}-12-31` ? now : `${year}-12-31`;
  // last year up to the same day, so both sides cover the same time
  const lastYear = and(gte(expenses.date, `${Number(year) - 1}-01-01`), lte(expenses.date, `${Number(year) - 1}${last.slice(4)}`));
  // the story leaves out the spending when the database for expenses does not answer
  const loadExpenses = Promise.all([
    expensesDb.select({ date: sql<string>`${expenses.date}`, name: expenses.name, amount: expenses.amount, category: expenseCategories.name }).from(expenses).innerJoin(expenseCategories, eq(expenses.categoryId, expenseCategories.id)).where(and(gte(expenses.date, `${year}-01-01`), lte(expenses.date, last))).orderBy(asc(expenses.date), asc(expenses.id)),
    expensesDb.select({ total: sql<number>`coalesce(sum(${expenses.amount}), 0)` }).from(expenses).where(lastYear),
  ]).catch(() => null);
  const [money, allGoals, food, allJobs] = await Promise.all([loadExpenses, findGoals(eq(goals.year, Number(year))), db.select({ date: foodEntries.date, rice: foodEntries.rice, items: foodEntries.items }).from(foodEntries).where(and(gte(foodEntries.date, `${year}-01-01`), lte(foodEntries.date, last))), db.select().from(jobs).orderBy(asc(jobs.startDate))]);
  const facts = wrappedFacts({ year: Number(year), now, goals: allGoals.map((g) => ({ ...g, isDone: statusText(g, last) === "Done", hasPlaces: countsPlaces(g.unit) })), spent: money?.[0] ?? [], spentLastYear: money?.[1][0].total ?? 0, food, jobs: allJobs });
  return <Wrapped facts={facts} />;
}
