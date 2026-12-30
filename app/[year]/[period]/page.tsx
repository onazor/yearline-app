import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Arrow } from "@/app/components/FoodCells";
import { Tick } from "@/app/components/FoodTags";
import { CategoryRow } from "@/app/components/CategoryRow";
import { ProgressBar } from "@/app/components/ProgressBar";
import { StepList } from "@/app/components/StepList";
import { StatusTag } from "@/app/components/StatusTag";
import { requireLogin } from "@/lib/auth";
import { amountText, formatDate, resultText } from "@/lib/format";
import { findGoals, goalResults, notPlanned, statusText, type Goal } from "@/lib/goals";
import { addUp, isYearly, logMonth, monthOf, monthSummary, periodResults, quarterEnd, quarterOf, stepQuarter, stepShare, today, topSteps, yearOf } from "@/lib/progress";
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
    const { target, logCount } = addUp(goalResults(g).filter((r) => r.quarter === quarter));
    return logCount > 0 || (g.status !== "dropped" && target > 0);
  }
  const active = allGoals.filter(isActive);
  const quarterSteps = (g: Goal) => { const own = stepsIn(g, quarter); return { total: own.length, done: own.filter((s) => stepShare(s, g.steps) === 1).length }; };
  function isMet(g: Goal) {
    if (g.type === "steps") return quarterSteps(g).done === quarterSteps(g).total;
    const { total, target } = addUp(goalResults(g).filter((r) => r.quarter === quarter));
    return target > 0 && total >= target;
  }
  // today counts as a day that is left
  const isNow = yearOf(now) === Number(year) && quarterOf(now) === quarter;
  const daysLeft = (Date.parse(quarterEnd(Number(year), quarter)) - Date.parse(now)) / 86_400_000 + 1;
  const openCount = (g: Goal) => (g.type === "steps" ? stepsIn(g, null).length : notPlanned(g));
  const unplanned = allGoals.filter((g) => g.status === "active" && openCount(g) > 0);

  return (
    <>
      <div className="flex flex-wrap items-center gap-x-1">
        <h1 className="mr-2">Q{quarter} {year}</h1>
        <Link href={quarter === 1 ? `/${Number(year) - 1}/q4` : `/${year}/q${quarter - 1}`} aria-label="Quarter before" className="text-button flex min-w-11 items-center justify-center desk:min-w-8"><Arrow d="M7.5 2.5L4 6l3.5 3.5" /></Link>
        <Link href={quarter === 4 ? `/${Number(year) + 1}/q1` : `/${year}/q${quarter + 1}`} aria-label="Quarter after" className="text-button flex min-w-11 items-center justify-center desk:min-w-8"><Arrow d="M4.5 2.5L8 6 4.5 9.5" /></Link>
        <Link href={`/${year}`} className="link sm:ml-auto">All of {year}</Link>
      </div>
      {active.length > 0 && <p className="text-sm text-muted">{active.length} {active.length === 1 ? "goal" : "goals"}, {active.filter(isMet).length} achieved{isNow && `, ${daysLeft} ${daysLeft === 1 ? "day" : "days"} left`}</p>}
      <nav aria-label="Monthly reviews" className="mt-1 flex flex-wrap gap-x-4">{months.map((m) => <Link key={m} href={`/${year}/${String(m).padStart(2, "0")}/review`} className="link">Review {monthName(m)}</Link>)}</nav>
      {!allGoals.length && <p className="mt-6">No goals for {year} yet.</p>}

      {active.length > 0 && (
        <div aria-hidden className="quarter-row table-head mt-4">
          {["Goal", "Status", `Q${quarter}`, ...months.map((m) => monthName(m, "short"))].map((name, i) => <span key={name} className={i ? "cell lg:border-transparent lg:py-1" : "px-2 py-1"}>{name}{isNow && name === monthName(monthOf(now), "short") && <span className="ml-1 text-xs font-medium text-ink">Now</span>}</span>)}
        </div>
      )}
      {categories.filter((c) => active.some((g) => g.category === c)).map((c) => (
        <section key={c} aria-label={c} className="mt-8 lg:mt-0">
          <CategoryRow goals={active.filter((g) => g.category === c)} now={now} row="quarter-row" />
          <ul>
            {active.filter((g) => g.category === c).map((g) => (
              <li key={g.id} className="quarter-row row text-sm max-lg:flex max-lg:flex-wrap max-lg:items-center max-lg:gap-x-3 max-lg:py-3">
                <div className="max-lg:w-full lg:py-1.5 lg:pr-3 lg:pl-2"><Link href={`/goals/${g.id}?q=${quarter}`} className="title-link leading-snug max-lg:text-base">{g.title}</Link>{g.finishBy && <p className="text-xs text-muted">Finish by Q{g.finishBy}</p>}</div>
                <div className="cell max-lg:mt-1.5"><StatusTag status={statusText(g, now)} /></div>
                <div className={`cell relative max-lg:mt-1.5 ${isMet(g) ? "lg:bg-(--tag-green) lg:pr-5 lg:text-(--tag-green-ink)" : ""}`}>
                  {g.type === "repeating" ? <QuarterTotal goal={g} quarter={quarter} /> : <p>{quarterSteps(g).done} of {amountText(quarterSteps(g).total, "steps")}</p>}
                  {isMet(g) && <><span className="sr-only">, achieved</span><Tick className="absolute top-2 right-1.5 size-3 max-lg:hidden" /></>}
                </div>
                {/* steps need more room than one month, so in a narrow window they go under the goal */}
                {g.type === "repeating" ? <Months goal={g} months={months} now={now} /> : <div className="text-base max-lg:mt-2 max-lg:w-full desk:text-sm [&>ul>li:last-child]:border-b-0 lg:max-xl:col-span-full lg:max-xl:border-t lg:max-xl:border-line lg:px-2 xl:col-span-3 xl:border-l xl:border-line"><StepList goal={g} steps={stepsIn(g, quarter)} canReorder={false} now={now} /></div>}
              </li>
            ))}
          </ul>
        </section>
      ))}

      {unplanned.length > 0 && (
        <section aria-label="Not planned yet" className="mt-10">
          <h2 className="section-head">Goals that are not fully planned yet</h2>
          <ul className="text-sm lg:grid lg:grid-cols-2 lg:gap-x-8">{unplanned.map((g) => <li key={g.id} className="row flex items-baseline justify-between gap-4 py-2 lg:px-2"><Link href={`/goals/${g.id}`} className="title-link min-w-0">{g.title}</Link><p className="shrink-0 text-muted">{openCount(g)} not planned</p></li>)}</ul>
        </section>
      )}
    </>
  );
}

const monthName = (month: number, length: "long" | "short" = "long") => formatDate(`2027-${String(month).padStart(2, "0")}-01`, { month: length });

function QuarterTotal({ goal, quarter }: { goal: Goal; quarter: number }) {
  const total = addUp(goalResults(goal).filter((r) => r.quarter === quarter));
  return <><p>{resultText(total, goal.unit!)}</p>{!isYearly(goal.targets) && goal.period !== "quarter" && <p className="text-xs text-muted lg:text-current">{total.periodsMet} of {total.periods} {goal.period}{total.periods === 1 ? "" : "s"} met</p>}</>;
}

function Months({ goal, months, now }: { goal: Goal; months: number[]; now: string }) {
  const period = goal.period!;
  const unit = goal.unit!;
  const results = periodResults(goal.year, period, goal.targets, goal.logs);

  return (
      <ol className="mt-3 grid w-full grid-cols-3 gap-x-3 sm:gap-x-6 lg:contents">
        {months.map((month) => {
          // a target for the whole year has no target for one month
          const summary = { ...monthSummary(results, goal.logs, period, month), ...(isYearly(goal.targets) && { target: 0 }) };
          const logs = goal.logs.filter((l) => logMonth(l.date, goal.year, period) === month).toReversed();
          const isFuture = `${goal.year}-${String(month).padStart(2, "0")}-01` > now;
          const isNow = yearOf(now) === goal.year && monthOf(now) === month;
          const met = summary.target > 0 && summary.total >= summary.target;
          return (
            <li key={month} className={`cell relative min-w-0 ${met ? "lg:bg-(--tag-green) lg:text-(--tag-green-ink)" : ""}`}>
              <p className={`mb-1 lg:sr-only ${isNow ? "font-medium" : "text-muted"}`}>{monthName(month)}</p>
              {summary.target > 0 && <ProgressBar share={summary.total / summary.target} className="lg:hidden" />}
              <p className={`max-lg:mt-1 ${summary.logCount ? "" : "text-xs text-muted"}`}>{summary.logCount ? resultText(summary, unit) : isFuture && summary.target ? `Target ${amountText(summary.target, unit)}` : isFuture ? "Not started" : "No entries"}</p>
              {met && <><span className="sr-only">Target met</span><Tick className="absolute top-2 right-1.5 size-3 max-lg:hidden" /></>}
              {summary.target > 0 && !isFuture && !met && <ProgressBar share={summary.total / summary.target} className="mt-1 max-lg:hidden" />}
              {period === "week" && !isYearly(goal.targets) && summary.logCount > 0 && <p className={met ? "text-muted lg:text-current" : "text-muted"}>{summary.periodsMet} of {summary.periods} weeks met</p>}
              {logs.length > 0 && (
                // the lists start closed, so the page stays short
                <details>
                  <summary className={`toggle -ml-1 list-item content-center ${met ? "lg:text-current" : ""}`}>{logs.length} {logs.length === 1 ? "log" : "logs"}</summary>
                  <ul>{logs.map((l) => <li key={l.id} className="py-0.5 wrap-anywhere"><span>{formatDate(l.date)}, {amountText(l.amount, unit)}</span>{l.note && <span className={met ? "text-muted lg:text-current" : "text-muted"}>, {l.note}</span>}</li>)}</ul>
                </details>
              )}
            </li>
          );
        })}
      </ol>
  );
}
