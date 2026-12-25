import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GoalForm } from "@/app/components/GoalForm";
import { findGoals } from "@/lib/goals";
import { today } from "@/lib/progress";
import { goals } from "@/lib/schema";

export const metadata: Metadata = { title: "Edit goal" };

export default async function EditGoalPage({ params }: PageProps<"/goals/[id]/edit">) {
  const [goal] = await findGoals(eq(goals.id, Number((await params).id) || 0));
  if (!goal) notFound();
  return <><h1>Edit goal</h1><GoalForm goal={goal} year={goal.year} now={today()} /></>;
}
