import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CategoryName } from "@/app/components/CategoryName";
import { ProgressBar } from "@/app/components/ProgressBar";
import { StepList } from "@/app/components/StepList";
import { StatusTag } from "@/app/components/StatusTag";
import { requireLogin } from "@/lib/auth";
import { amountText, formatDate, resultText } from "@/lib/format";
import { findGoals, statusText, type Goal } from "@/lib/goals";
import { addUp, isYearly, logMonth, monthOf, monthSummary, periodResults, stepQuarter, today, topSteps, yearOf } from "@/lib/progress";
import { categories, goals } from "@/lib/schema";

export async function generateMetadata({ params }: PageProps<"/[year]/[period]">): Promise<Metadata> {
  const { year, period } = await params;
  return { title: `${period.toUpperCase()} ${year}` };
}

export default async function QuarterPage({ params }: PageProps<"/[year]/[period]">) {
  await requireLogin();
  const { year, period } = await params;
  if (!/^20\d\d$/.test(year) || !/^q[1-4]$/i.test(period)) notFound();
  const quarter = Number(period[1]);
  const months = [quarter * 3 - 2, quarter * 3 - 1, quarter * 3];
  const now = today();
  const allGoals = await findGoals(eq(goals.year, Number(year)));

  const stepsIn = (g: Goal, q: number | null) => topSteps(g.steps).filter((s) => stepQuarter(s, g.steps, g.year) === q);
  function isActive(g: Goal) {
    if (g.type === "steps") return g.status !== "dropped" && stepsIn(g, quarter).length > 0;
    const { target, logCount } = addUp(periodResults(g.year, g.period!, g.targets, g.logs).filter((r) => r.quarter === quarter));
    return logCount > 0 || (g.status !== "dropped" && target > 0);
  }
  const active = allGoals.filter(isActive);
  const unplanned = allGoals.filter((g) => g.type === "steps" && g.status === "active" && stepsIn(g, null).length > 0);

  return (
    <>
      <p className="text-sm text-muted"><Link href={`/${year}`} className="link">{year}</Link></p>
      <h1>Q{quarter} {year}</h1>
      <nav aria-label="Monthly reviews" className="mt-1 flex flex-wrap gap-x-4">{months.map((m) => <Link key={m} href={`/${year}/${String(m).padStart(2, "0")}/review`} className="link">Review {monthName(m)}</Link>)}</nav>
      {!allGoals.length && <p className="mt-6">No goals for {year} yet.</p>}

      {categories.filter((c) => active.some((g) => g.category === c)).map((c) => (
        <section key={c} aria-label={c} className="mt-8">
          <h2 className="category-row"><CategoryName name={c} /></h2>
          <ul>
            {active.filter((g) => g.category === c).map((g) => (
              <li key={g.id} className="row gap-x-8 py-3 lg:grid lg:grid-cols-[18rem_minmax(0,1fr)]">
                <div>
                  <Link href={`/goals/${g.id}?q=${quarter}`} className="title-link leading-snug">{g.title}</Link>
                  {g.type === "repeating" && <QuarterTotal goal={g} quarter={quarter} />}
                  <p className="mt-1.5"><StatusTag status={statusText(g, now)} /></p>
                  {g.finishBy && <p className="mt-1 text-sm text-muted">Finish by Q{g.finishBy}</p>}
                </div>
                {g.type === "repeating" ? <Months goal={g} months={months} now={now} /> : <StepList goal={g} steps={stepsIn(g, quarter)} canReorder={false} now={now} />}
              </li>
            ))}
          </ul>
        </section>
      ))}

      {unplanned.length > 0 && (
        <section aria-label="Steps without a quarter" className="mt-10">
          <h2 className="mb-2">Goals with steps that have no quarter yet</h2>
          <ul>{unplanned.map((g) => <li key={g.id} className="row py-2"><Link href={`/goals/${g.id}`} className="title-link">{g.title}</Link><p className="text-sm text-muted">{stepsIn(g, null).length} not planned</p></li>)}</ul>
        </section>
      )}
    </>
  );
}

const monthName = (month: number) => formatDate(`2027-${String(month).padStart(2, "0")}-01`, { month: "long" });

function QuarterTotal({ goal, quarter }: { goal: Goal; quarter: number }) {
  const total = addUp(periodResults(goal.year, goal.period!, goal.targets, goal.logs).filter((r) => r.quarter === quarter));
  return <p className="text-sm text-muted">{resultText(total, goal.unit!)}{!isYearly(goal.targets) && `, ${total.periodsMet} of ${total.periods} ${goal.period}${total.periods === 1 ? "" : "s"} met`}</p>;
}

function Months({ goal, months, now }: { goal: Goal; months: number[]; now: string }) {
  const period = goal.period!;
  const unit = goal.unit!;
  const results = periodResults(goal.year, period, goal.targets, goal.logs);

  return (
      <ol className="mt-3 grid grid-cols-3 gap-x-3 sm:gap-x-6 lg:mt-0">
        {months.map((month) => {
          // a target for the whole year has no target for one month
          const summary = { ...monthSummary(results, goal.logs, period, month), ...(isYearly(goal.targets) && { target: 0 }) };
          const logs = goal.logs.filter((l) => logMonth(l.date, goal.year, period) === month).toReversed();
          const isFuture = `${goal.year}-${String(month).padStart(2, "0")}-01` > now;
          const isNow = yearOf(now) === goal.year && monthOf(now) === month;
          return (
            <li key={month} className="text-sm">
              <p className={`mb-1 ${isNow ? "font-medium" : "text-muted"}`}>{monthName(month)}</p>
              {summary.target > 0 && <ProgressBar share={summary.total / summary.target} />}
              <p className="mt-1">{summary.logCount ? resultText(summary, unit) : isFuture && summary.target ? `Target ${amountText(summary.target, unit)}` : isFuture ? "Not started" : "No entries"}</p>
              {period === "week" && !isYearly(goal.targets) && summary.logCount > 0 && <p className="text-muted">{summary.periodsMet} of {summary.periods} weeks met</p>}
              {logs.length > 0 && (
                // the lists start closed, so the page stays short
                <details>
                  <summary className="toggle -ml-1 list-item content-center">{logs.length} {logs.length === 1 ? "log" : "logs"}</summary>
                  <ul>{logs.map((l) => <li key={l.id} className="py-0.5 wrap-anywhere"><span>{formatDate(l.date)}, {amountText(l.amount, unit)}</span>{l.note && <span className="text-muted">, {l.note}</span>}</li>)}</ul>
                </details>
              )}
            </li>
          );
        })}
      </ol>
  );
}
