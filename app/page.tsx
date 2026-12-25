import { and, asc, eq, gt, inArray } from "drizzle-orm";
import Link from "next/link";
import { requireLogin } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDate, formatNumber, resultText } from "@/lib/format";
import { findGoals, logGoal, newestLog, type Goal } from "@/lib/goals";
import { isStepBehind, isStepUpcoming, periodResults, periodStart, periodStarts, quarterOf, repeatingStatus, stepDoneDate, subSteps, today, topSteps, yearOf, type Period } from "@/lib/progress";
import { goals } from "@/lib/schema";
import { LogRow } from "./components/LogRow";
import { ProgressBar } from "./components/ProgressBar";
import { QuickLog } from "./components/QuickLog";
import { StepCheckbox } from "./components/StepCheckbox";

export default async function Home() {
  await requireLogin();
  const now = today();
  const year = yearOf(now);
  const weekYear = yearOf(periodStart(now, "week"));
  const active = await findGoals(and(inArray(goals.year, [weekYear, year]), eq(goals.status, "active"))!);
  const thisYear = active.filter((g) => g.year === year);

  // in early January, last year's weekly goals stay here until their last week ends
  const lastWeekGoals = active.filter((g) => g.year === weekYear && g.period === "week");
  const weekly = lastWeekGoals.length ? lastWeekGoals : thisYear.filter((g) => g.period === "week");
  const groups = [
    { title: "This week", goals: weekly },
    { title: "This month", goals: thisYear.filter((g) => g.period === "month") },
    { title: "This quarter", goals: thisYear.filter((g) => g.period === "quarter") },
  ].filter((g) => g.goals.length);

  const upcoming = thisYear.filter((g) => g.type === "steps").flatMap((goal) => topSteps(goal.steps).map((step) => {
    const subs = subSteps(goal.steps, step.id);
    const show = (s: typeof step) => isStepUpcoming(s, goal.steps, year, now) || s.doneDate === now;
    const dueSubs = subs.filter(show);
    // a step with sub-steps shows the ones due soon, or else the next one to do
    const toTick = subs.length ? (dueSubs.length ? dueSubs : subs.filter((s) => !s.doneDate).slice(0, 1)) : [step];
    return { goal, step, subs, toTick, visible: show(step) || dueSubs.length > 0 };
  })).filter((s) => s.visible);

  const latestLogs = active.flatMap((goal) => goal.logs.map((log) => ({ goal, log }))).sort((a, b) => b.log.id - a.log.id).slice(0, 5);

  return (
    <div className="max-w-3xl">
      <h1>{formatDate(now, { weekday: "long", month: "long", day: "numeric", year: "numeric" })}</h1>
      {thisYear.length > 0 && <p><Link href={`/${year}/${now.slice(5, 7)}/review`} className="inline-flex min-h-11 items-center text-muted underline">Review {formatDate(now, { month: "long" })}</Link></p>}
      {!thisYear.length && <NoGoals year={year} />}
      {groups.map((group) => (
        <section key={group.title} aria-label={group.title} className="mt-10">
          <h2 className="mb-2">{group.title}</h2>
          <ul>{group.goals.map((goal) => <RepeatingGoal key={goal.id} goal={goal} now={now} />)}</ul>
        </section>
      ))}

      {thisYear.some((g) => g.type === "steps") && (
        <section aria-label="Steps" className="mt-10">
          <h2 className="mb-2">Steps due soon or planned for Q{quarterOf(now)}</h2>
          {!upcoming.length && <p className="text-muted">Nothing is planned for this quarter yet. Open a goal and choose a quarter for a step.</p>}
          <ul>
            {upcoming.map(({ goal, step, subs, toTick }) => (
              <li key={step.id} className="border-t border-line py-3">
                {subs.length > 0 && <p className="font-semibold">{step.title}</p>}
                {toTick.map((s) => <StepCheckbox key={s.id} id={s.id} title={s.dueDate ? `${s.title}, due ${formatDate(s.dueDate)}` : s.title} done={!!s.doneDate} />)}
                <p className="text-sm text-muted">
                  {subs.length > 0 && `${subs.filter((s) => s.doneDate).length} of ${subs.length} sub-steps, `}
                  {[step, ...subs].some((s) => isStepBehind(s, goal.steps, year, now)) && "behind, "}
                  {stepDoneDate(step, goal.steps) && "done, "}
                  <Link href={`/goals/${goal.id}`} className="underline">{goal.title}</Link>
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {latestLogs.length > 0 && (
        <section aria-label="Latest logs" className="mt-10">
          <h2 className="mb-2">Latest logs</h2>
          <ul>{latestLogs.map(({ goal, log }) => <LogRow key={log.id} log={log} goal={logGoal(goal, now)} showTitle />)}</ul>
        </section>
      )}
    </div>
  );
}

function RepeatingGoal({ goal, now }: { goal: Goal; now: string }) {
  const period = goal.period as Period;
  const results = periodResults(goal.year, period, goal.targets, goal.logs);
  const current = results.find((r) => r.start === periodStart(now, period));
  const loggedToday = goal.logs.filter((l) => l.date === now).length;
  const left = current ? current.target - current.total : 0;
  const info = current ? [
    current.target > 0 && (current.met ? `done for this ${period}` : `${formatNumber(left)} to go`),
    `${repeatingStatus(results, now)} for the year`,
    loggedToday > 0 && `${loggedToday} ${loggedToday === 1 ? "entry" : "entries"} today`,
  ] : [`the first counted week starts ${formatDate(periodStarts(goal.year, period)[0])}`];
  const infoText = info.filter(Boolean).join(", ");

  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-line py-3">
      <div className="min-w-0 flex-1 basis-40">
        <Link href={`/goals/${goal.id}`} className="font-semibold">{goal.title}</Link>
        {current && <p className="font-mono text-sm">{resultText(current, goal.unit!)}</p>}
        {current && current.target > 0 && <ProgressBar share={current.total / current.target} />}
        <p className="mt-1 text-sm text-muted">{infoText.charAt(0).toUpperCase() + infoText.slice(1)}</p>
      </div>
      <QuickLog goal={logGoal(goal, now)} newest={newestLog(goal)} canLogToday />
    </li>
  );
}

async function NoGoals({ year }: { year: number }) {
  const later = await db.select().from(goals).where(gt(goals.year, year)).orderBy(asc(goals.year), asc(goals.sortOrder));
  const next = later.filter((g) => g.year === later[0].year);
  if (!next.length) return <p className="mt-6">No active goals for {year}. <Link href={`/${year}/start`} className="underline">Bring some forward from {year - 1}?</Link></p>;
  return (
    <section className="mt-6">
      <p>No active goals for {year}. Your {next[0].year} goals start on January 1, and you can plan their steps now.</p>
      <ul className="mt-6">{next.map((g) => <li key={g.id} className="border-t border-line py-3"><Link href={`/goals/${g.id}`} className="font-semibold">{g.title}</Link><p className="text-sm text-muted">{g.category}</p></li>)}</ul>
    </section>
  );
}
