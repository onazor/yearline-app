import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CategoryIcon } from "@/app/components/CategoryName";
import { Arrow } from "@/app/components/FoodCells";
import { Tick } from "@/app/components/FoodTags";
import { ProgressBar } from "@/app/components/ProgressBar";
import { RestoreStep } from "@/app/components/RestoreStep";
import { ReviewForm } from "@/app/components/ReviewForm";
import { ReviewMonths } from "@/app/components/ReviewMonths";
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
  const yearReviews = await db.select().from(reviews).where(eq(reviews.year, year));
  const review = yearReviews.find((r) => r.month === month);
  const noted = yearReviews.filter((r) => r.wentWell || r.gotInTheWay || r.toChange).map((r) => r.month);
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
    const { total, target } = byQuarter ? inQuarter : summary;
    const met = !hasTarget ? false : byQuarter ? total >= target : goal.period === "week" ? summary.periodsMet === summary.periods : summary.periodsMet > 0;
    return { goal, hasTarget, met, share: hasTarget ? total / target : null, isMissing: !summary.logCount && !byQuarter, detail: summary.logCount || byQuarter ? detail : "Forgot to log?", text: summary.logCount ? resultText(byQuarter ? { ...summary, target: 0 } : summary, goal.unit!) : "No entries" };
  });

  const stepGoals = allGoals.filter((g) => g.type === "steps");
  const doneSteps = stepGoals.flatMap((goal) => topSteps(goal.steps).flatMap((s) => [s, ...subSteps(goal.steps, s.id)]).filter((s) => inMonth(stepDoneDate(s, goal.steps))).map((step) => ({ goal, step, date: stepDoneDate(step, goal.steps)! })));
  const openSteps = stepGoals.filter((g) => g.status === "active").flatMap((goal) => topSteps(goal.steps).filter((s) => isStepToReview(s, goal.steps, year, quarter, now, goal.finishBy)).map((step) => ({ goal, step })));
  const droppedSteps = stepGoals.flatMap((goal) => goal.steps.filter((s) => inMonth(s.droppedDate)));

  function stepInfo({ goal, step }: (typeof openSteps)[number]) {
    const subs = subSteps(goal.steps, step.id);
    return [step.plannedQuarter ? `Planned for Q${step.plannedQuarter}` : "Not planned", goal.finishBy && `goal finishes by Q${goal.finishBy}`, step.dueDate && `due ${formatDate(step.dueDate)}`, subs.length > 0 && `${subs.filter((s) => s.doneDate).length} of ${subs.length} sub-steps`].filter(Boolean).join(", ");
  }

  // finished steps under their goal, in the order of their dates
  const doneByGoal = Map.groupBy(doneSteps.toSorted((a, b) => a.date.localeCompare(b.date)), (s) => s.goal);
  const withTarget = results.filter((r) => r.hasTarget);
  const missing = results.filter((r) => r.isMissing).length;
  const summary = [
    withTarget.length > 0 && `${withTarget.filter((r) => r.met).length} of ${withTarget.length} ${withTarget.length === 1 ? "target" : "targets"} met${isOver ? "" : " so far"}`,
    doneSteps.length > 0 && `${doneSteps.length} ${doneSteps.length === 1 ? "step" : "steps"} done`,
    missing > 0 && `${missing} ${missing === 1 ? "goal" : "goals"} without entries`,
  ].filter(Boolean).join(", ");

  return (
    <>
      <div className="flex flex-wrap items-center gap-x-1 gap-y-1">
        <h1 className="mr-2">Review of {monthTitle(year, month)}</h1>
        <Link href={month === 1 ? monthPath(year - 1, 12) : monthPath(year, month - 1)} aria-label="Previous month" className="text-button flex min-w-11 items-center justify-center desk:min-w-8"><Arrow d="M7.5 2.5L4 6l3.5 3.5" /></Link>
        <Link href={month === 12 ? monthPath(year + 1, 1) : monthPath(year, month + 1)} aria-label="Next month" className="text-button flex min-w-11 items-center justify-center desk:min-w-8"><Arrow d="M4.5 2.5L8 6 4.5 9.5" /></Link>
        <Link href={`/${year}/q${quarter}`} className="link sm:ml-auto">Q{quarter} {year}</Link>
      </div>
      <p className="text-sm text-muted">{isFuture ? "This month has not started yet." : summary}</p>
      <ReviewMonths year={year} month={month} now={now} noted={noted} />

      {/* on a wide screen the notes stay next to the results, to look at both while writing */}
      <div className="mt-6 grid gap-x-8 gap-y-10 xl:grid-cols-[minmax(0,1fr)_19rem] xl:grid-rows-[auto_1fr] xl:items-start">
        {!isFuture && <div className="grid min-w-0 gap-y-10">
          <section aria-label="Results">
            <div className="review-row items-baseline border-b border-line text-sm text-muted"><h2 className="px-2 pb-1 text-xl font-bold text-ink max-lg:col-span-2">Results</h2>{["Progress", "Target"].map((name) => <span key={name} aria-hidden className="px-2 py-1 max-lg:hidden">{name}</span>)}</div>
            {!results.length && <p className="px-2 py-3 text-sm text-muted">No repeating goals in this month.</p>}
            <ul>
              {results.map(({ goal, text, detail, met, share, isMissing }) => (
                <li key={goal.id} className="review-row row text-sm max-lg:gap-x-3 max-lg:py-3 lg:hover:bg-sidebar">
                  <div className="flex gap-2 max-lg:col-span-2 max-lg:mb-1 lg:px-2 lg:py-2"><CategoryIcon name={goal.category} className="mt-0.5 size-4" /><Link href={`/goals/${goal.id}?q=${quarter}`} className="min-w-0 title-link leading-snug max-lg:text-base">{goal.title}</Link></div>
                  <div className="cell lg:py-2"><p className={isMissing ? "text-muted" : ""}>{text}</p>{share !== null && <ProgressBar share={share} className="mt-1" />}</div>
                  <div className={`cell flex items-center gap-1 lg:py-2 ${met ? "bg-(--tag-green) font-medium text-(--tag-green-ink) max-lg:self-start max-lg:justify-self-end max-lg:rounded-sm max-lg:px-1.5" : "text-muted max-lg:items-start max-lg:justify-end max-lg:text-right"}`}>{met && <Tick />}{isMissing ? <Link href={`/goals/${goal.id}?q=${quarter}`} className="underline decoration-control-border underline-offset-4 hover:text-ink">{detail}</Link> : <span>{detail}</span>}</div>
                </li>
              ))}
            </ul>
          </section>

          {doneSteps.length > 0 && (
            <section aria-label="Steps done this month">
              <div className="flex items-baseline justify-between border-b border-line text-sm text-muted"><h2 className="px-2 pb-1 text-xl font-bold text-ink">Steps done this month</h2><span aria-hidden className="px-2 py-1 max-sm:hidden">Date</span></div>
              <ul>
                {[...doneByGoal].map(([goal, done]) => (
                  <li key={goal.id} className="row py-2 lg:px-2">
                    <p className="flex gap-2 text-sm"><CategoryIcon name={goal.category} className="mt-0.5 size-4" /><Link href={`/goals/${goal.id}`} className="min-w-0 title-link leading-snug max-lg:text-base">{goal.title}</Link></p>
                    <ul className="mt-1 pl-6">
                      {done.map(({ step, date }) => <li key={step.id} className="flex items-baseline justify-between gap-4 py-1 text-sm"><span className="flex min-w-0 items-baseline gap-2 wrap-anywhere"><Tick className="size-3 translate-y-0.5 text-accent" />{step.title}</span><span className="shrink-0 text-muted tabular-nums"><span className="sr-only">done </span>{formatDate(date, { month: "short", day: "numeric" })}</span></li>)}
                    </ul>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>}

        <section aria-label="Notes" className="xl:sticky xl:top-6 xl:col-start-2 xl:row-span-2 xl:row-start-1"><h2 className="border-b border-line px-2 pb-1 text-xl font-bold">Notes</h2><ReviewForm key={`${year}-${month}`} year={year} month={month} review={review} /></section>

        <section aria-label="Unfinished steps" className="min-w-0 xl:col-start-1">
          <h2 className="border-b border-line px-2 pb-1 text-xl font-bold">Unfinished steps up to Q{quarter}</h2>
          {openSteps.length ? <p className="py-2 text-sm text-muted lg:px-2">To keep a step where it is, leave it as is.{quarter === 4 && <> To move steps to {year + 1}, <Link href={`/${year + 1}/start`} className="underline">bring their goals forward</Link>.</>}</p> : <p className="py-3 text-sm text-muted lg:px-2">Nothing left to decide.</p>}
          <ul>{openSteps.map((s) => <ReviewStep key={s.step.id} step={s.step} quarter={Math.max(quarter, stepQuarter(s.step, s.goal.steps, year) ?? quarter)} goalTitle={s.goal.title} info={stepInfo(s)} />)}</ul>
          {droppedSteps.length > 0 && <>
            <h3 className="mt-6 mb-1 font-semibold lg:px-2">Steps dropped this month</h3>
            <ul>{droppedSteps.map((s) => <li key={s.id} className="flex items-center justify-between gap-3 row text-sm text-muted lg:px-2"><span>{s.title}, dropped {fullDate(s.droppedDate!)}</span><RestoreStep id={s.id} title={s.title} /></li>)}</ul>
          </>}
        </section>
      </div>
    </>
  );
}
