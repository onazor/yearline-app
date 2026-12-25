import { and, eq, gt, inArray } from "drizzle-orm";
import Link from "next/link";
import { requireLogin } from "@/lib/auth";
import { amountText, formatDate, resultText } from "@/lib/format";
import { findGoals, logGoal, newestLog, type Goal } from "@/lib/goals";
import { behindBy, isStepBehind, isStepUpcoming, lastTarget, nextPeriodStart, periodResults, periodStart, periodStarts, quarterOf, stepQuarter, subSteps, today, topSteps, yearOf, type Period } from "@/lib/progress";
import { goals } from "@/lib/schema";
import { LogRow } from "./components/LogRow";
import { ProgressBar } from "./components/ProgressBar";
import { QuickLog } from "./components/QuickLog";
import { StepCheckbox } from "./components/StepCheckbox";
import { StatusTag } from "./components/StatusTag";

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
    { period: "week", goals: weekly },
    { period: "month", goals: thisYear.filter((g) => g.period === "month") },
    { period: "quarter", goals: thisYear.filter((g) => g.period === "quarter") },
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
    <div className="page">
      <h1>{formatDate(now, { weekday: "long", month: "long", day: "numeric", year: "numeric" })}</h1>
      {thisYear.length > 0 && <Link href={`/${year}/${now.slice(5, 7)}/review`} className="link mt-1">Review {formatDate(now, { month: "long" })}</Link>}
      {!thisYear.length && <NoGoals now={now} />}
      {groups.map((group) => (
        <section key={group.period} aria-label={`This ${group.period}`} className="mt-8">
          <h2 className="row pb-1.5">This {group.period}<span className="ml-2 text-sm font-normal text-muted">{daysLeft(group.goals[0], now)}</span></h2>
          <ul>{group.goals.map((goal) => <RepeatingGoal key={goal.id} goal={goal} now={now} />)}</ul>
        </section>
      ))}

      {thisYear.some((g) => g.type === "steps") && (
        <section aria-label="Steps" className="mt-10">
          <h2 className="row pb-1.5">Steps for Q{quarterOf(now)}</h2>
          {!upcoming.length && <p className="mt-2 text-muted">Nothing is planned for this quarter yet. Open a goal and choose a quarter for a step.</p>}
          <ul>
            {upcoming.map(({ goal, step, subs, toTick }) => (
              <li key={step.id} className="row gap-x-6 py-1 sm:grid sm:grid-cols-[minmax(0,1fr)_minmax(0,19rem)]">
                <div>
                  {toTick.map((s) => <StepCheckbox key={s.id} id={s.id} title={s.dueDate ? `${s.title}, due ${formatDate(s.dueDate)}` : s.title} done={!!s.doneDate} />)}
                  {subs.length > 0 && <p className="-mt-1 mb-1 pl-7 text-sm text-muted">{step.title}, {subs.filter((s) => s.doneDate).length} of {subs.length} sub-steps</p>}
                </div>
                <p className="flex min-w-0 items-center gap-2 text-sm text-muted max-sm:-mt-1 max-sm:mb-1 max-sm:pl-7">
                  <Link href={`/goals/${goal.id}`} className="truncate hover:underline">{goal.title}</Link>
                  {[step, ...subs].some((s) => isStepBehind(s, goal.steps, year, now)) && <span className="ml-auto"><StatusTag status="Behind" /></span>}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {latestLogs.length > 0 && (
        <section aria-label="Latest logs" className="mt-10">
          <h2 className="row pb-1.5">Latest logs</h2>
          <ul>{latestLogs.map(({ goal, log }) => <LogRow key={log.id} log={log} goal={logGoal(goal, now)} showTitle />)}</ul>
        </section>
      )}
    </div>
  );
}

// today counts as a day that is left
function daysLeft(goal: Goal, now: string) {
  const period = goal.period as Period;
  const days = (Date.parse(nextPeriodStart(periodStart(now, period), period)) - Date.parse(now)) / 86_400_000;
  return days === 1 ? "Last day" : `${days} days left`;
}

function RepeatingGoal({ goal, now }: { goal: Goal; now: string }) {
  const period = goal.period as Period;
  const results = periodResults(goal.year, period, goal.targets, goal.logs);
  const current = results.find((r) => r.start === periodStart(now, period));
  const loggedToday = goal.logs.filter((l) => l.date === now).length;

  return (
    <li className="row flex flex-wrap items-center justify-between gap-x-4 py-2">
      <div className="min-w-0 flex-1 basis-44 gap-x-4 max-sm:flex max-sm:flex-wrap max-sm:items-center sm:grid sm:grid-cols-[minmax(0,1fr)_10rem_6rem] sm:items-center">
        <Link href={`/goals/${goal.id}`} className="title-link basis-full leading-snug">{goal.title}</Link>
        <div className="text-sm">
          {current ? resultText(current, goal.unit!) : `The first counted week starts ${formatDate(periodStarts(goal.year, period)[0])}`}
          {loggedToday > 0 && <span className="text-muted">, {loggedToday} today</span>}
          {current && current.target > 0 && <ProgressBar share={current.total / current.target} className="mt-1 w-32 sm:w-40" />}
        </div>
        <div>{behindBy(results, now) > 0 && <StatusTag status="Behind" />}</div>
      </div>
      <QuickLog goal={logGoal(goal, now)} newest={newestLog(goal)} canLogToday />
    </li>
  );
}

async function NoGoals({ now }: { now: string }) {
  const year = yearOf(now);
  const later = await findGoals(gt(goals.year, year));
  const nextYear = Math.min(...later.map((g) => g.year));
  const next = later.filter((g) => g.year === nextYear);
  if (!next.length) return <p className="mt-6">No active goals for {year}. <Link href={`/${year}/start`} className="underline">Bring some forward from {year - 1}?</Link></p>;

  const days = (Date.parse(`${nextYear}-01-01`) - Date.parse(now)) / 86_400_000;
  const toPlan = (goal: Goal) => topSteps(goal.steps).filter((s) => !stepQuarter(s, goal.steps, goal.year)).length;
  const unplanned = next.filter((g) => g.type === "steps" && toPlan(g) > 0);
  const ready = next.filter((g) => !unplanned.includes(g));

  return (
    <>
      <p className="mt-2">Your {nextYear} goals start in {days === 1 ? "1 day" : `${days} days`}. <Link href={`/${nextYear}`} className="underline underline-offset-4">See the full year</Link></p>
      <div className="mt-8 space-y-10">
        {unplanned.length > 0 && (
          <section aria-label="Choose quarters">
            <h2 className="row pb-1.5">Choose a quarter for these steps</h2>
            <ul>{unplanned.map((g) => <li key={g.id} className="row py-2 sm:flex sm:justify-between sm:gap-6"><Link href={`/goals/${g.id}`} className="title-link">{g.title}</Link><p className="shrink-0 text-sm text-muted">{toPlan(g)} of {topSteps(g.steps).length} steps have no quarter</p></li>)}</ul>
          </section>
        )}
        {ready.length > 0 && (
          <section aria-label="Ready to start">
            <h2 className="row pb-1.5">Ready for January</h2>
            <ul>{ready.map((g) => <li key={g.id} className="row py-2 sm:flex sm:justify-between sm:gap-6"><Link href={`/goals/${g.id}`} className="title-link">{g.title}</Link><p className="text-sm text-muted">{g.type === "steps" ? "All steps have a quarter" : `${amountText(lastTarget(g.targets)?.amount ?? 0, g.unit!)} per ${g.period}`}</p></li>)}</ul>
          </section>
        )}
      </div>
    </>
  );
}
