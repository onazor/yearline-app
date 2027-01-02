import { and, asc, eq, gt, inArray, isNotNull } from "drizzle-orm";
import Link from "next/link";
import { requireLogin } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDate, resultText } from "@/lib/format";
import { findGoals, logGoal, newestLog, statusText, type Goal } from "@/lib/goals";
import { addUp, isStepBehind, isStepUpcoming, isYearly, nextPeriodStart, periodResults, periodStart, periodStarts, quarterOf, subSteps, today, topSteps, yearOf, type Period } from "@/lib/progress";
import { goals, jobs as allJobs, profile as profiles } from "@/lib/schema";
import { CategoryIcon } from "./components/CategoryName";
import type { Job } from "./components/CareerLine";
import { LogRow } from "./components/LogRow";
import { NextYear } from "./components/NextYear";
import { Profile, type ProfileInfo } from "./components/Profile";
import { ProgressBar } from "./components/ProgressBar";
import { QuickLog } from "./components/QuickLog";
import { StepCheckbox } from "./components/StepCheckbox";
import { StatusTag } from "./components/StatusTag";
import { TodaySummary } from "./components/TodaySummary";
import { SourceButton } from "./components/SourceButton";
import { WrappedLink } from "./components/WrappedLink";

export default async function Home() {
  await requireLogin();
  // the pictures have their own address, so they are not read here
  const [saved] = await db.select({ name: profiles.name, notes: profiles.notes, coverY: profiles.coverY, version: profiles.version, hasPhoto: isNotNull(profiles.photo).mapWith(Boolean), hasCover: isNotNull(profiles.cover).mapWith(Boolean) }).from(profiles);
  const jobs = await db.select().from(allJobs).orderBy(asc(allJobs.startDate), asc(allJobs.id));
  return <div data-wide><Today jobs={jobs} profile={saved ?? { name: "", notes: "", coverY: 50, version: 0, hasPhoto: false, hasCover: false }} /></div>;
}

// the profile, then what to log and do now
async function Today({ profile, jobs }: { profile: ProfileInfo; jobs: Job[] }) {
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
    const show = (s: typeof step) => isStepUpcoming(s, goal.steps, year, now, goal.finishBy) || s.doneDate === now;
    const dueSubs = subs.filter(show);
    // a step with sub-steps shows the ones due soon, or else the next one to do
    const toTick = subs.length ? (dueSubs.length ? dueSubs : subs.filter((s) => !s.doneDate).slice(0, 1)) : [step];
    return { goal, step, subs, toTick, visible: show(step) || dueSubs.length > 0 };
  })).filter((s) => s.visible);

  const latestLogs = active.flatMap((goal) => goal.logs.filter((log) => log.id > 0).map((log) => ({ goal, log }))).sort((a, b) => b.log.id - a.log.id).slice(0, 5);

  // before the first goals start, Home is for planning them
  if (!active.length) {
    const later = (await findGoals(gt(goals.year, year))).filter((g) => g.status === "active");
    const nextYear = Math.min(...later.map((g) => g.year));
    if (later.length) return <NextYear goals={later.filter((g) => g.year === nextYear)} year={nextYear} now={now} profile={profile} jobs={jobs} />;
  }

  const statuses = thisYear.map((g) => statusText(g, now));

  return (
    <>
      <Profile profile={profile} jobs={jobs} now={now} title={formatDate(now, { weekday: "long", month: "long", day: "numeric", year: "numeric" })} link={thisYear.length > 0 && <Link href={`/${year}/${now.slice(5, 7)}/review`} className="link">Review {formatDate(now, { month: "long" })}</Link>}>
        {["On track", "Behind", "Done"].map((status) => ({ status, count: statuses.filter((s) => s === status).length })).filter((s) => s.count).map(({ status, count }) => (
          <Link key={status} href={`/${year}?status=${status}`} className="flex min-h-11 items-center gap-2 hover:underline desk:min-h-8"><StatusTag status={status} />{count} {count === 1 ? "goal" : "goals"}</Link>
        ))}
      </Profile>
      <div className="mx-auto max-w-6xl px-4 sm:px-8">
        {!thisYear.length && <p className="mt-6">No active goals for {year}. <Link href={`/${year}/start`} className="underline">Bring some forward from {year - 1}?</Link></p>}
        <WrappedLink now={now} />
        <TodaySummary now={now} />

        {/* on a laptop, logging and the latest logs are on the left, and steps are on the right */}
        <div className="mt-6 grid grid-cols-1 gap-x-8 gap-y-10 lg:grid-cols-[minmax(0,1fr)_16.5rem] xl:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="space-y-8">
            {groups.map((group) => (
              <section key={group.period} aria-label={`This ${group.period}`}>
                <h2 className="section-head">This {group.period}{" "}<span className="text-sm font-normal">{daysLeft(group.goals[0], now)}</span></h2>
                <ul>{group.goals.map((goal) => <RepeatingGoal key={goal.id} goal={goal} now={now} />)}</ul>
              </section>
            ))}

            {latestLogs.length > 0 && (
              <section aria-label="Latest logs">
                <h2 className="section-head">Latest logs</h2>
                <ul>{latestLogs.map(({ goal, log }) => <LogRow key={log.id} log={log} goal={logGoal(goal, now)} showTitle />)}</ul>
              </section>
            )}
          </div>

          <div className="space-y-10">
            {thisYear.some((g) => g.type === "steps") && (
              <section aria-label="Steps">
                <h2 className="section-head">Steps for Q{quarterOf(now)}</h2>
                {!upcoming.length && <p className="mt-2 text-sm text-muted lg:px-2">Nothing is planned for this quarter yet. Open a goal and choose a quarter for a step.</p>}
                <ul>
                  {upcoming.map(({ goal, step, subs, toTick }) => (
                    <li key={step.id} className="row py-1.5 lg:px-2">
                      {toTick.map((s) => <StepCheckbox key={s.id} id={s.id} title={s.dueDate ? `${s.title}, due ${formatDate(s.dueDate)}` : s.title} done={!!s.doneDate} />)}
                      <div className="-mt-1 pl-7 text-sm text-muted">
                        {subs.length > 0 && <p>{step.title}, {subs.filter((s) => s.doneDate).length} of {subs.length} sub-steps</p>}
                        <p className="flex min-w-0 items-center gap-2">
                          <CategoryIcon name={goal.category} className="size-3.5" />
                          <Link href={`/goals/${goal.id}`} className="truncate py-0.5 hover:underline">{goal.title}</Link>
                          {[step, ...subs].some((s) => isStepBehind(s, goal.steps, year, now, goal.finishBy)) && <span className="ml-auto"><StatusTag status="Behind" /></span>}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        </div>
      </div>
    </>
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
  const current = results.find((r) => r.start <= now && now <= r.end);
  // a target for the whole year shows the progress of the year
  const yearly = isYearly(goal.targets);
  const shown = yearly ? addUp(results) : current;
  const log = logGoal(goal, now);
  const loggedToday = goal.logs.filter((l) => l.date === now).length;

  return (
    <li className="row flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2.5 lg:px-2 lg:hover:bg-sidebar">
      <div className="flex min-w-0 flex-1 basis-44 gap-2.5">
        <CategoryIcon name={goal.category} className="mt-0.5 size-4.5" />
        <div className="min-w-0 flex-1">
          <Link href={`/goals/${goal.id}`} className="title-link leading-snug">{goal.title}</Link>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-sm">
            <p>{shown ? `${resultText(shown, goal.unit!)}${yearly ? " this year" : ""}` : `The first counted week starts ${formatDate(periodStarts(goal.year, period)[0])}`}{loggedToday > 0 && <span className="text-muted wrap-anywhere">, {log.todayLog ? `today${log.todayLog.note && `: ${log.todayLog.note}`}` : `${loggedToday} today`}</span>}</p>
            {statusText(goal, now) === "Behind" && <StatusTag status="Behind" />}
          </div>
          {shown && shown.target > 0 && <ProgressBar share={shown.total / shown.target} className="mt-1.5 max-w-60" />}
        </div>
      </div>
      {log.source ? <SourceButton kind={log.source} /> : <QuickLog goal={log} newest={newestLog(goal)} canLogToday />}
    </li>
  );
}
