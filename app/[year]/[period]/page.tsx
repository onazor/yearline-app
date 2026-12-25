import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { StepList } from "@/app/components/StepList";
import { requireLogin } from "@/lib/auth";
import { amountText, formatDate, resultText } from "@/lib/format";
import { findGoals, statusText, type Goal } from "@/lib/goals";
import { addUp, logMonth, monthSummary, periodResults, stepQuarter, today, topSteps } from "@/lib/progress";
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
      <h1>Q{quarter} {year}</h1>
      <p className="mt-2 text-muted">{monthName(months[0])} to {monthName(months[2])}, part of <Link href={`/${year}`} className="underline">{year}</Link></p>
      <nav aria-label="Monthly reviews" className="flex flex-wrap gap-x-4 text-muted">{months.map((m) => <Link key={m} href={`/${year}/${String(m).padStart(2, "0")}/review`} className="flex min-h-11 items-center underline">Review {monthName(m)}</Link>)}</nav>
      {!allGoals.length && <p className="mt-6">No goals for {year} yet.</p>}

      {categories.filter((c) => active.some((g) => g.category === c)).map((c) => (
        <section key={c} aria-label={c} className="mt-10">
          <h2 className="mb-2">{c}</h2>
          <ul>
            {active.filter((g) => g.category === c).map((g) => (
              <li key={g.id} className="border-t border-line py-4">
                <Link href={`/goals/${g.id}?q=${quarter}`} className="font-semibold">{g.title}</Link>
                <p className="text-sm text-muted">{statusText(g, now)}{g.status === "active" && " for the year"}</p>
                {g.type === "repeating" ? <Months goal={g} quarter={quarter} months={months} now={now} /> : <div className="mt-2 max-w-3xl sm:pl-8"><StepList goal={g} steps={stepsIn(g, quarter)} canReorder={false} now={now} /></div>}
              </li>
            ))}
          </ul>
        </section>
      ))}

      {unplanned.length > 0 && (
        <section aria-label="Steps without a quarter" className="mt-10">
          <h2 className="mb-2">Goals with steps that have no quarter yet</h2>
          <ul>{unplanned.map((g) => <li key={g.id} className="border-t border-line py-3"><Link href={`/goals/${g.id}`} className="font-semibold">{g.title}</Link><p className="text-sm text-muted">{stepsIn(g, null).length} not planned</p></li>)}</ul>
        </section>
      )}
    </>
  );
}

const monthName = (month: number) => formatDate(`2027-${String(month).padStart(2, "0")}-01`, { month: "long" });

function Months({ goal, quarter, months, now }: { goal: Goal; quarter: number; months: number[]; now: string }) {
  const period = goal.period!;
  const unit = goal.unit!;
  const results = periodResults(goal.year, period, goal.targets, goal.logs);
  const total = addUp(results.filter((r) => r.quarter === quarter));

  return (
    <>
      <p className="mt-1 font-mono text-sm">{resultText(total, unit)}, {total.periodsMet} of {total.periods} {period}{total.periods === 1 ? "" : "s"} met</p>
      <ol className="mt-3 grid gap-x-6 gap-y-3 sm:grid-cols-3">
        {months.map((month) => {
          const summary = monthSummary(results, goal.logs, period, month);
          const logs = goal.logs.filter((l) => logMonth(l.date, goal.year, period) === month).toReversed();
          const isFuture = `${goal.year}-${String(month).padStart(2, "0")}-01` > now;
          return (
            <li key={month} className="text-sm">
              <p className="text-muted">{monthName(month)}</p>
              <p className="font-mono">{summary.logCount ? resultText(summary, unit) : isFuture && summary.target ? `Target ${amountText(summary.target, unit)}` : isFuture ? "Not started" : "No entries"}</p>
              {period === "week" && summary.logCount > 0 && <p className="text-muted">{summary.periodsMet} of {summary.periods} weeks met</p>}
              {logs.length > 0 && (
                // long lists start closed, so the page stays short
                <details open={logs.length <= 5}>
                  <summary className="min-h-11 cursor-pointer py-2 text-muted">{logs.length} {logs.length === 1 ? "log" : "logs"}</summary>
                  <ul>{logs.map((l) => <li key={l.id} className="py-0.5 wrap-anywhere"><span className="font-mono">{formatDate(l.date)}, {amountText(l.amount, unit)}</span>{l.note && <span className="text-muted">, {l.note}</span>}</li>)}</ul>
                </details>
              )}
            </li>
          );
        })}
      </ol>
    </>
  );
}
