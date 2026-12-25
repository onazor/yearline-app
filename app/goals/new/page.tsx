import type { Metadata } from "next";
import { GoalForm } from "@/app/components/GoalForm";
import { requireLogin } from "@/lib/auth";
import { today, yearOf } from "@/lib/progress";

export const metadata: Metadata = { title: "New goal" };

export default async function NewGoalPage({ searchParams }: PageProps<"/goals/new">) {
  await requireLogin();
  const now = today();
  return <div className="page"><h1>New goal</h1><GoalForm year={Number((await searchParams).year) || yearOf(now)} now={now} /></div>;
}
