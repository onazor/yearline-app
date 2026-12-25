import { and, eq, gt, inArray } from "drizzle-orm";
import Link from "next/link";
import { requireLogin } from "@/lib/auth";
import { amountText, formatDate, formatNumber, resultText } from "@/lib/format";
import { findGoals, logGoal, newestLog, type Goal } from "@/lib/goals";
import { behindBy, isStepBehind, isStepUpcoming, lastTarget, nextPeriodStart, periodResults, periodStart, periodStarts, quarterOf, stepDoneDate, stepQuarter, subSteps, today, topSteps, yearOf, type Period } from "@/lib/progress";
import { goals } from "@/lib/schema";
import { LogRow } from "./components/LogRow";
import { ProgressBar } from "./components/ProgressBar";
import { QuickLog } from "./components/QuickLog";
import { StepCheckbox } from "./components/StepCheckbox";
import { WeekDays } from "./components/WeekDays";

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

  const upcoming = thisYear.filter((g) => g.type === "steps").map((goal) => ({ goal, steps: topSteps(goal.steps).map((step) => {
    const subs = subSteps(goal.steps, step.id);
    const show = (s: typeof step) => isStepUpcoming(s, goal.steps, year, now) || s.doneDate === now;
    const dueSubs = subs.filter(show);
    // a step with sub-steps shows the ones due soon, or else the next one to do
    const toTick = subs.length ? (dueSubs.length ? dueSubs : subs.filter((s) => !s.doneDate).slice(0, 1)) : [step];
    return { step, subs, toTick, visible: show(step) || dueSubs.length > 0 };
  }).filter((s) => s.visible) })).filter((g) => g.steps.length);

  const latestLogs = active.flatMap((goal) => goal.logs.map((log) => ({ goal, log }))).sort((a, b) => b.log.id - a.log.id).slice(0, 5);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-x-6">
        <h1>{formatDate(now, { weekday: "long", month: "long", day: "numeric", year: "numeric" })}</h1>
        {thisYear.length > 0 && <Link href={`/${year}/${now.slice(5, 7)}/review`} className="link">Review {formatDate(now, { month: "long" })}</Link>}
      </div>
      {!thisYear.length && <NoGoals now={now} />}
      <div className="mt-6 grid gap-x-16 gap-y-10 lg:grid-cols-[minmax(0,1fr)_25rem] lg:grid-rows-[auto_1fr]">
        <div className="space-y-8">
          {groups.map((group) => (
            <section key={group.period} aria-label={`This ${group.period}`}>
              <h2>This {group.period}<span className="text-base font-normal text-muted">, {daysLeft(group.goals[0], now)}</span></h2>
              <ul className="divide-y divide-line">{group.goals.map((goal) => <RepeatingGoal key={goal.id} goal={goal} now={now} />)}</ul>
            </section>
          ))}
        </div>

        {thisYear.some((g) => g.type === "steps") && (
          <section aria-label="Steps" className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
            <h2>Steps for Q{quarterOf(now)}</h2>
            {!upcoming.length && <p className="mt-2 text-muted">Nothing is planned for this quarter yet. Open a goal and choose a quarter for a step.</p>}
            {upcoming.map(({ goal, steps }) => (
              <div key={goal.id} className="mt-4">
                <h3 className="text-sm text-muted"><Link href={`/goals/${goal.id}`}>{goal.title}</Link></h3>
                <ul>
                  {steps.map(({ step, subs, toTick }) => {
                    const info = [subs.length > 0 && `${subs.filter((s) => s.doneDate).length} of ${subs.length} sub-steps`, [step, ...subs].some((s) => isStepBehind(s, goal.steps, year, now)) && "behind", stepDoneDate(step, goal.steps) && "done"].filter(Boolean).join(", ");
                    return (
                      <li key={step.id}>
                        {subs.length > 0 && <p className="mt-2 font-semibold">{step.title}</p>}
                        {toTick.map((s) => <StepCheckbox key={s.id} id={s.id} title={s.dueDate ? `${s.title}, due ${formatDate(s.dueDate)}` : s.title} done={!!s.doneDate} />)}
                        {info && <p className="-mt-1.5 mb-1.5 pl-8 text-sm text-muted">{info.charAt(0).toUpperCase() + info.slice(1)}</p>}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </section>
        )}

        {latestLogs.length > 0 && (
          <section aria-label="Latest logs" className="lg:col-start-1">
            <h2 className="mb-1">Latest logs</h2>
            <ul className="divide-y divide-line">{latestLogs.map(({ goal, log }) => <LogRow key={log.id} log={log} goal={logGoal(goal, now)} showTitle />)}</ul>
          </section>
        )}
      </div>
    </>
  );
}

// today counts as a day that is left
function daysLeft(goal: Goal, now: string) {
  const period = goal.period as Period;
  const days = (Date.parse(nextPeriodStart(periodStart(now, period), period)) - Date.parse(now)) / 86_400_000;
  return days === 1 ? "last day" : `${days} days left`;
}

function RepeatingGoal({ goal, now }: { goal: Goal; now: string }) {
  const period = goal.period as Period;
  const results = periodResults(goal.year, period, goal.targets, goal.logs);
  const current = results.find((r) => r.start === periodStart(now, period));
  const loggedToday = goal.logs.filter((l) => l.date === now).length;
  const behind = behindBy(results, now);
  const info = current ? [
    current.target > 0 && (current.met ? "done" : `${formatNumber(current.target - current.total)} to go`),
    behind > 0 && `behind by ${formatNumber(behind)} for the year`,
    loggedToday > 0 && (loggedToday === 1 ? "logged today" : `${loggedToday} entries today`),
  ].filter(Boolean).join(", ") : `the first counted week starts ${formatDate(periodStarts(goal.year, period)[0])}`;

  return (
    <li className="flex flex-wrap items-center justify-between gap-x-3 py-3.5">
      <div className="min-w-0 flex-1 basis-48">
        <Link href={`/goals/${goal.id}`} className="leading-snug font-semibold">{goal.title}</Link>
        {current && period === "week" && <WeekDays start={current.start} loggedDates={goal.logs.map((l) => l.date)} now={now} />}
        {current && period !== "week" && current.target > 0 && <ProgressBar total={current.total} target={current.target} />}
        <p className="mt-1.5 text-sm">{current && <span className="figures font-semibold">{resultText(current, goal.unit!)}</span>}<span className="text-muted">{current && info && ", "}{current ? info : info.charAt(0).toUpperCase() + info.slice(1)}</span></p>
      </div>
      <QuickLog goal={logGoal(goal, now)} newest={newestLog(goal)} canLogToday met={current?.met} />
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
      <p className="mt-2 text-lg">Your {nextYear} goals start in {days === 1 ? "1 day" : `${days} days`}. <Link href={`/${nextYear}`} className="underline underline-offset-4">See the full year</Link></p>
      <div className="mt-8 grid gap-x-16 gap-y-10 lg:grid-cols-2">
        {unplanned.length > 0 && (
          <section aria-label="Choose quarters">
            <h2>Choose a quarter for these steps</h2>
            <ul className="mt-1 divide-y divide-line">{unplanned.map((g) => <li key={g.id} className="py-2.5"><Link href={`/goals/${g.id}`} className="font-semibold">{g.title}</Link><p className="text-sm text-muted">{toPlan(g)} of {topSteps(g.steps).length} steps have no quarter</p></li>)}</ul>
          </section>
        )}
        {ready.length > 0 && (
          <section aria-label="Ready to start">
            <h2>Ready for January</h2>
            <ul className="mt-1 divide-y divide-line">{ready.map((g) => <li key={g.id} className="py-2.5"><Link href={`/goals/${g.id}`} className="font-semibold">{g.title}</Link><p className="text-sm text-muted">{g.type === "steps" ? "All steps have a quarter" : `${amountText(lastTarget(g.targets)?.amount ?? 0, g.unit!)} per ${g.period}`}</p></li>)}</ul>
          </section>
        )}
      </div>
    </>
  );
}
