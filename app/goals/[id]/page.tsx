import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AddStep } from "@/app/components/AddStep";
import { LogRow } from "@/app/components/LogRow";
import { ProgressBar } from "@/app/components/ProgressBar";
import { QuickLog } from "@/app/components/QuickLog";
import { RestoreStep } from "@/app/components/RestoreStep";
import { StepRow } from "@/app/components/StepRow";
import { amountText, formatDate, fullDate, periodName, resultText } from "@/lib/format";
import { findGoals, logGoal, newestLog, type Goal } from "@/lib/goals";
import { addUp, isStepBehind, logDateRange, logQuarter, periodResults, periodStart, quarterEnd, repeatingStatus, stepDoneDate, stepQuarter, stepsProgress, stepsStatus, subSteps, today, topSteps, yearOf } from "@/lib/progress";
import { goals } from "@/lib/schema";

async function getGoal(params: Promise<{ id: string }>) {
  const [goal] = await findGoals(eq(goals.id, Number((await params).id) || 0));
  if (!goal) notFound();
  return goal;
}

export async function generateMetadata({ params }: PageProps<"/goals/[id]">): Promise<Metadata> {
  return { title: (await getGoal(params)).title };
}

export default async function GoalPage({ params, searchParams }: PageProps<"/goals/[id]">) {
  const goal = await getGoal(params);
  const q = Number((await searchParams).q);
  const quarter = [1, 2, 3, 4].includes(q) ? q : null;
  const status = goal.status === "active" ? "" : `, ${goal.status}`;

  return (
    <>
      <h1>{goal.title}</h1>
      <p className="mt-2 text-muted">{goal.category}, {goal.year}{status}</p>
      {goal.notes && <p className="mt-4 max-w-prose whitespace-pre-wrap">{goal.notes}</p>}
      {goal.type === "repeating" ? <Repeating goal={goal} quarter={quarter} /> : <Steps goal={goal} quarter={quarter} />}
    </>
  );
}

function QuarterTabs({ goal, quarter }: { goal: Goal; quarter: number | null }) {
  return (
    <nav aria-label="Quarter" className="mt-8 flex border-b border-line">
      {[null, 1, 2, 3, 4].map((q) => (
        <Link key={q} href={q ? `/goals/${goal.id}?q=${q}` : `/goals/${goal.id}`} scroll={false} aria-current={q === quarter ? "page" : undefined} className={`flex min-h-11 items-center px-3 ${q === quarter ? "border-b-2 border-ink font-semibold" : "text-muted"}`}>{q ? `Q${q}` : "All year"}</Link>
      ))}
    </nav>
  );
}

function Repeating({ goal, quarter }: { goal: Goal; quarter: number | null }) {
  const now = today();
  const period = goal.period!;
  const unit = goal.unit!;
  const results = periodResults(goal.year, period, goal.targets, goal.logs);
  const year = addUp(results);
  const finished = results.filter((r) => r.end < now);
  const current = results.find((r) => r.start === periodStart(now, period));
  const range = logDateRange(goal.year, period);
  const logs = goal.logs.filter((l) => !quarter || logQuarter(l.date, goal.year, period) === quarter);

  // all year shows one row per quarter, and a quarter shows one row per week, month, or quarter
  const rows = quarter ? results.filter((r) => r.quarter === quarter).map((r) => ({ name: periodName(r, period), start: r.start, end: r.end, periodsMet: r.met ? 1 : 0, periods: r.target > 0 ? 1 : 0, total: r.total, target: r.target, logCount: r.logCount }))
    : [1, 2, 3, 4].map((n) => { const inQuarter = results.filter((r) => r.quarter === n); return { name: `Q${n}`, start: inQuarter[0].start, end: inQuarter.at(-1)!.end, ...addUp(inQuarter) }; });

  return (
    <>
      <section aria-label="Progress" className="mt-6 flex flex-wrap items-start justify-between gap-4">
        <div className="flex-1 basis-64">
          {current && <p className="font-mono">{resultText(current, unit)} this {period}</p>}
          <p className="font-mono">{resultText(year, unit)} this year</p>
          {year.target > 0 && <ProgressBar share={year.total / year.target} />}
          <p className="mt-2 text-sm text-muted">Target met in {year.periodsMet} of {year.periods} {period}s</p>
          {finished.length > 0 && <p className="text-sm text-muted">{repeatingStatus(results, now) === "behind" ? "Behind" : "On track"}: the plan was {amountText(addUp(finished).target, unit)} by {formatDate(finished.at(-1)!.end)}</p>}
        </div>
        {now >= range.from ? <QuickLog goal={logGoal(goal, now)} newest={newestLog(goal)} canLogToday={now <= range.to} /> : <p className="text-muted">You can add logs from {fullDate(range.from)}.</p>}
      </section>

      <QuarterTabs goal={goal} quarter={quarter} />
      <table className="w-full text-left text-sm">
        <caption className="sr-only">Results for {quarter ? `Q${quarter}` : "the year"}</caption>
        <thead className="text-muted"><tr><th className="py-2 pr-3 font-normal">{quarter ? "Period" : "Quarter"}</th><th className="pr-3 font-normal">Result</th><th className="font-normal">Target met</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.start} className="border-t border-line">
              <th className="py-2 pr-3 font-normal">{r.name}</th>
              <td className="pr-3 font-mono">{r.logCount ? resultText(r, unit) : r.start > now ? `Target ${amountText(r.target, unit)}` : "No entries"}</td>
              <td>{r.start > now ? "Not started" : !r.periods ? "No target" : !quarter ? `${r.periodsMet} of ${r.periods} ${period}s` : r.periodsMet ? "Met" : r.end < now ? "Not met" : "In progress"}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <section aria-label="Logs" className="mt-10">
        <h2 className="mb-2">{quarter ? `Logs in Q${quarter}` : "All logs"}</h2>
        {!logs.length && <p className="text-muted">No entries yet.</p>}
        <ul>{logs.map((log) => <LogRow key={log.id} log={log} goal={logGoal(goal, now)} extra={yearOf(periodStart(log.date, period)) < goal.year ? "before the first counted week" : undefined} />)}</ul>
      </section>

      <section aria-label="Target" className="mt-10">
        <h2 className="mb-2">Target</h2>
        <ul>{goal.targets.map((t) => <li key={t.id} className="border-t border-line py-2 text-sm">{t.amount ? `${amountText(t.amount, unit)} per ${period}` : "No target"}, from {fullDate(t.startDate)}</li>)}</ul>
      </section>

      {goal.steps.length > 0 && (
        <section aria-label="Ideas" className="mt-10">
          <h2 className="mb-2">Ideas</h2>
          <ul>{goal.steps.filter((s) => !s.droppedDate).map((s) => <li key={s.id} className="border-t border-line py-2">{s.title}{s.doneDate && <span className="text-sm text-muted">, done {fullDate(s.doneDate)}</span>}</li>)}</ul>
        </section>
      )}
    </>
  );
}

function Steps({ goal, quarter }: { goal: Goal; quarter: number | null }) {
  const now = today();
  const progress = stepsProgress(goal.steps);
  const unplanned = topSteps(goal.steps).filter((s) => !stepQuarter(s, goal.steps, goal.year)).length;
  const shown = topSteps(goal.steps).filter((s) => !quarter || stepQuarter(s, goal.steps, goal.year) === quarter);
  const dropped = goal.steps.filter((s) => s.droppedDate);

  function stepInfo(step: Goal["steps"][number]) {
    const subs = subSteps(goal.steps, step.id);
    const doneDate = stepDoneDate(step, goal.steps);
    const pastQuarter = !!step.plannedQuarter && quarterEnd(goal.year, step.plannedQuarter) < now;
    const info = [
      subs.length > 0 && `${subs.filter((s) => s.doneDate).length} of ${subs.length} sub-steps`,
      doneDate ? `done ${formatDate(doneDate)}` : step.dueDate && `due ${formatDate(step.dueDate)}`,
      isStepBehind(step, goal.steps, goal.year, now) && (pastQuarter ? "past its planned quarter" : "past its due date"),
    ].filter(Boolean).join(", ");
    return info.charAt(0).toUpperCase() + info.slice(1);
  }

  return (
    <>
      <section aria-label="Progress" className="mt-6">
        <p className="font-mono">{progress.done} of {progress.total} steps done, {Math.round(progress.share * 100)}% overall</p>
        <ProgressBar share={progress.share} />
        <p className="mt-2 text-sm text-muted">{stepsStatus(goal.steps, goal.year, now) === "behind" ? "Behind" : "On track"}{unplanned > 0 && `, ${unplanned} not planned yet`}</p>
      </section>

      <QuarterTabs goal={goal} quarter={quarter} />
      <section aria-label="Steps">
        <h2 className="sr-only">Steps</h2>
        {!shown.length && <p className="py-4 text-muted">{quarter ? `No steps planned for Q${quarter}.` : "No steps yet. Add the first one below."}</p>}
        <ul>
          {shown.map((step) => {
            const subs = subSteps(goal.steps, step.id);
            return (
              <li key={step.id} className="border-b border-line py-2">
                <StepRow step={step} subCount={subs.length} info={stepInfo(step)} canReorder={!quarter} />
                {subs.length > 0 && <ul className="pl-4 sm:pl-8">{subs.map((s) => <li key={s.id}><StepRow step={s} subCount={0} info={stepInfo(s)} canReorder /></li>)}</ul>}
              </li>
            );
          })}
        </ul>
        {!quarter && <AddStep goalId={goal.id} />}
      </section>

      {dropped.length > 0 && (
        <section aria-label="Dropped steps" className="mt-10">
          <h2 className="mb-2">Dropped steps</h2>
          <ul>{dropped.map((s) => <li key={s.id} className="flex items-center justify-between border-t border-line text-muted"><span>{s.title}, dropped {fullDate(s.droppedDate!)}</span><RestoreStep id={s.id} title={s.title} /></li>)}</ul>
        </section>
      )}
    </>
  );
}
