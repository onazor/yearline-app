import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BringForwardForm } from "@/app/components/BringForwardForm";
import { requireLogin } from "@/lib/auth";
import { amountText } from "@/lib/format";
import { findGoals } from "@/lib/goals";
import { lastTarget, stepShare, topSteps } from "@/lib/progress";
import { goals } from "@/lib/schema";

export const metadata: Metadata = { title: "Bring goals forward" };

export default async function StartYearPage({ params }: PageProps<"/[year]/start">) {
  await requireLogin();
  const { year: yearText } = await params;
  if (!/^20\d\d$/.test(yearText)) notFound();
  const year = Number(yearText);
  const [oldGoals, newGoals] = await Promise.all([findGoals(eq(goals.year, year - 1)), findGoals(eq(goals.year, year))]);

  const list = oldGoals.map((g) => {
    const target = lastTarget(g.targets);
    const left = topSteps(g.steps).filter((s) => stepShare(s, g.steps) < 1).length;
    const noun = g.type === "steps" ? "unfinished step" : "open idea";
    const info = [target && `${amountText(target.amount, g.unit!)} per ${g.period}`, (g.type === "steps" || left > 0) && `${left} ${noun}${left === 1 ? "" : "s"}`, g.status !== "active" && g.status].filter(Boolean).join(", ");
    const alreadyThere = newGoals.some((n) => n.title === g.title);
    // finished goals start unticked
    const finished = g.status === "done" || g.status === "dropped" || (g.type === "steps" && g.steps.length > 0 && left === 0);
    return { id: g.id, title: g.title, info, checked: !finished && !alreadyThere, alreadyThere };
  });

  return (
    <div className="max-w-3xl">
      <h1>Bring goals from {year - 1} to {year}</h1>
      {!list.length ? <p className="mt-6">There are no goals in {year - 1}. <Link href={`/goals/new?year=${year}`} className="underline">Create a goal for {year}</Link></p> : <>
        <p className="mt-4 text-muted">Each goal is copied with its last target and unfinished steps or ideas. Logs, planned quarters, and due dates stay in {year - 1}.</p>
        <BringForwardForm year={year} goals={list} />
      </>}
    </div>
  );
}
