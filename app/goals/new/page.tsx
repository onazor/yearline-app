import type { Metadata } from "next";
import { GoalForm } from "@/app/components/GoalForm";
import { requireLogin } from "@/lib/auth";
import { db } from "@/lib/db";
import { findCategories } from "@/lib/expenses";
import { ownItems } from "@/lib/food";
import { today, yearOf } from "@/lib/progress";
import { foodEntries } from "@/lib/schema";

export const metadata: Metadata = { title: "New goal" };

export default async function NewGoalPage({ searchParams }: PageProps<"/goals/new">) {
  await requireLogin();
  const now = today();
  // what a goal can be connected to, and the form also works without the database for expenses
  const [food, expenseCategories] = await Promise.all([db.select({ items: foodEntries.items }).from(foodEntries), findCategories().catch(() => [])]);
  return <div className="page"><h1>New goal</h1><GoalForm year={Number((await searchParams).year) || yearOf(now)} now={now} foodWords={ownItems(food)} expenseCategories={expenseCategories} /></div>;
}
