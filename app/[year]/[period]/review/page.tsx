import { and, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { RestoreStep } from "@/app/components/RestoreStep";
import { ReviewForm } from "@/app/components/ReviewForm";
import { ReviewStep } from "@/app/components/ReviewStep";
import { requireLogin } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDate, fullDate, resultText } from "@/lib/format";
import { findGoals, goalResults } from "@/lib/goals";
import { addUp, isStepToReview, isYearly, monthOf, monthSummary, nextPeriodStart, periodResults, stepDoneDate, stepQuarter, subSteps, today, topSteps, yearOf } from "@/lib/progress";
import { goals, reviews } from "@/lib/schema";

const monthPath = (year: number, month: number) => `/${year}/${String(month).padStart(2, "0")}/review`;
const monthTitle = (year: number, month: number) => formatDate(`${year}-${String(month).padStart(2, "0")}-01`, { month: "long", year: "numeric" });

export async function generateMetadata({ params }: PageProps<"/[year]/[period]/review">): Promise<Metadata> {
  const { year, period } = await params;
  return { title: `Review ${period}/${year}` };
}

export default async function ReviewPage({ params }: PageProps<"/[year]/[period]/review">) {
  await requireLogin();
  const { year: yearText, period: monthText } = await params;
  if (!/^20\d\d$/.test(yearText) || !/^(0[1-9]|1[0-2])$/.test(monthText)) notFound();
  const year = Number(yearText);
  const month = Number(monthText);
  const quarter = Math.ceil(month / 3);
  const now = today();
  const allGoals = await findGoals(eq(goals.year, year));
  const [review] = await db.select().from(reviews).where(and(eq(reviews.year, year), eq(reviews.month, month)));
  const inMonth = (date: string | null) => !!date && yearOf(date) === year && monthOf(date) === month;
  const firstDay = `${yearText}-${monthText}-01`;
  const isFuture = firstDay > now;
  const isOver = nextPeriodStart(firstDay, "month") <= now;

  const results = allGoals.filter((g) => g.type === "repeating").flatMap((goal) => {
    const periods = periodResults(year, goal.period!, goal.targets, goal.logs);
    const summary = monthSummary(periods, goal.logs, goal.period!, month);
    const inQuarter = addUp(goalResults(goal).filter((r) => r.quarter === quarter));
    // quarterly goals and goals for the whole year are compared with the quarter
    const byQuarter = goal.period === "quarter" || isYearly(goal.targets);
    const hasTarget = byQuarter ? inQuarter.target > 0 : summary.target > 0;
    if (!summary.logCount && (!hasTarget || goal.status === "dropped")) return [];
    const detail = byQuarter ? `${resultText(inQuarter, goal.unit!)} for Q${quarter}` : goal.period === "week" ? `${summary.periodsMet} of ${summary.periods} weeks met` : !summary.target ? "No target" : summary.periodsMet ? "Target met" : isOver ? "Target not met" : "In progress";
    return { goal, detail: summary.logCount || byQuarter ? detail : "Check if you forgot to log", text: summary.logCount ? resultText(byQuarter ? { ...summary, target: 0 } : summary, goal.unit!) : "No entries" };
  });

  const stepGoals = allGoals.filter((g) => g.type === "steps");
  const doneSteps = stepGoals.flatMap((goal) => topSteps(goal.steps).flatMap((s) => [s, ...subSteps(goal.steps, s.id)]).filter((s) => inMonth(stepDoneDate(s, goal.steps))).map((step) => ({ goal, step })));
  const openSteps = stepGoals.filter((g) => g.status === "active").flatMap((goal) => topSteps(goal.steps).filter((s) => isStepToReview(s, goal.steps, year, quarter, now, goal.finishBy)).map((step) => ({ goal, step })));
  const droppedSteps = stepGoals.flatMap((goal) => goal.steps.filter((s) => inMonth(s.droppedDate)));

  function stepInfo({ goal, step }: (typeof openSteps)[number]) {
    const subs = subSteps(goal.steps, step.id);
    return [step.plannedQuarter ? `Planned for Q${step.plannedQuarter}` : "Not planned", goal.finishBy && `goal finishes by Q${goal.finishBy}`, step.dueDate && `due ${formatDate(step.dueDate)}`, subs.length > 0 && `${subs.filter((s) => s.doneDate).length} of ${subs.length} sub-steps`].filter(Boolean).join(", ");
  }

  return (
    <div className="page">
      <h1>Review of {monthTitle(year, month)}</h1>
      <nav aria-label="Months" className="mt-1 flex flex-wrap gap-x-4">
        <Link href={month === 1 ? monthPath(year - 1, 12) : monthPath(year, month - 1)} className="link">Previous month</Link>
        <Link href={month === 12 ? monthPath(year + 1, 1) : monthPath(year, month + 1)} className="link">Next month</Link>
        <Link href={`/${year}/q${quarter}`} className="link">Q{quarter} {year}</Link>
      </nav>

      {isFuture ? <p className="mt-6">This month has not started yet.</p> : (
        <section aria-label="Results" className="mt-8">
          <h2 className="mb-2">Results</h2>
          {!results.length && <p className="text-muted">No repeating goals in this month.</p>}
          <ul>
            {results.map(({ goal, text, detail }) => (
              <li key={goal.id} className="flex flex-wrap items-baseline justify-between gap-x-4 row py-2 text-sm">
                <Link href={`/goals/${goal.id}?q=${quarter}`} className="min-w-0 flex-1 basis-56 title-link text-base">{goal.title}</Link>
                <p className="text-sm sm:text-right"><span>{text}</span><span className="block text-muted">{detail}</span></p>
              </li>
            ))}
          </ul>
          {doneSteps.length > 0 && <>
            <h2 className="mt-8 mb-2">Steps done this month</h2>
            <ul>{doneSteps.map(({ goal, step }) => <li key={step.id} className="row py-2">{step.title}<span className="block text-sm text-muted">{goal.title}, done {formatDate(stepDoneDate(step, goal.steps)!)}</span></li>)}</ul>
          </>}
        </section>
      )}

      <section aria-label="Notes" className="mt-8"><h2 className="mb-2">Notes</h2><ReviewForm key={`${year}-${month}`} year={year} month={month} review={review} /></section>

      <section aria-label="Unfinished steps" className="mt-10">
        <h2 className="mb-2">Unfinished steps up to Q{quarter}</h2>
        {openSteps.length ? <p className="mb-3 text-sm text-muted">To keep a step where it is, leave it as is.{quarter === 4 && <> To move steps to {year + 1}, <Link href={`/${year + 1}/start`} className="underline">bring their goals forward</Link>.</>}</p> : <p className="text-muted">Nothing left to decide.</p>}
        <ul>{openSteps.map((s) => <ReviewStep key={s.step.id} step={s.step} quarter={Math.max(quarter, stepQuarter(s.step, s.goal.steps, year) ?? quarter)} goalTitle={s.goal.title} info={stepInfo(s)} />)}</ul>
        {droppedSteps.length > 0 && <>
          <h2 className="mt-8 mb-2">Steps dropped this month</h2>
          <ul>{droppedSteps.map((s) => <li key={s.id} className="flex items-center justify-between gap-3 row text-muted"><span>{s.title}, dropped {fullDate(s.droppedDate!)}</span><RestoreStep id={s.id} title={s.title} /></li>)}</ul>
        </>}
      </section>
    </div>
  );
}
