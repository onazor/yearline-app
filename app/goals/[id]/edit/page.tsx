import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GoalForm } from "@/app/components/GoalForm";
import { requireLogin } from "@/lib/auth";
import { db } from "@/lib/db";
import { findCategories } from "@/lib/expenses";
import { ownItems } from "@/lib/food";
import { findGoals } from "@/lib/goals";
import { today } from "@/lib/progress";
import { foodEntries, goals } from "@/lib/schema";

export const metadata: Metadata = { title: "Edit goal" };

export default async function EditGoalPage({ params }: PageProps<"/goals/[id]/edit">) {
  await requireLogin();
  const [goal] = await findGoals(eq(goals.id, Number((await params).id) || 0));
  if (!goal) notFound();
  // what a goal can be connected to, and the form also works without the database for expenses
  const [food, expenseCategories] = await Promise.all([db.select({ items: foodEntries.items }).from(foodEntries), findCategories().catch(() => [])]);
  return <><h1>Edit goal</h1><GoalForm goal={goal} year={goal.year} now={today()} foodWords={ownItems(food)} expenseCategories={expenseCategories} /></>;
}
