import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AddStep } from "@/app/components/AddStep";
import { IdeaRow } from "@/app/components/IdeaRow";
import { LogRow } from "@/app/components/LogRow";
import { ProgressBar } from "@/app/components/ProgressBar";
import { QuickLog } from "@/app/components/QuickLog";
import { RestoreStep } from "@/app/components/RestoreStep";
import { StepList } from "@/app/components/StepList";
import { DeleteTarget, TargetForm } from "@/app/components/TargetForm";
import { requireLogin } from "@/lib/auth";
import { amountText, formatDate, fullDate, periodName, resultText } from "@/lib/format";
import { findGoals, logGoal, newestLog, statusText, type Goal } from "@/lib/goals";
import { addUp, logDateRange, logQuarter, periodResults, periodStart, repeatingStatus, stepQuarter, stepsProgress, today, topSteps, yearOf } from "@/lib/progress";
import { goals } from "@/lib/schema";

// used by the page and its title, so both check the login
async function getGoal(params: Promise<{ id: string }>) {
  await requireLogin();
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
    <div className="max-w-3xl">
      <div className="flex items-start justify-between gap-4"><h1>{goal.title}</h1><Link href={`/goals/${goal.id}/edit`} aria-label="Edit goal" className="text-button flex items-center">Edit</Link></div>
      <p className="mt-2 text-muted">{goal.category}, <Link href={`/${goal.year}`} className="underline">{goal.year}</Link>{status}</p>
      {goal.notes && <p className="mt-4 max-w-prose whitespace-pre-wrap">{goal.notes}</p>}
      {goal.type === "repeating" ? <Repeating goal={goal} quarter={quarter} /> : <Steps goal={goal} quarter={quarter} />}
    </div>
  );
}

function QuarterTabs({ goal, quarter }: { goal: Goal; quarter: number | null }) {
  return (
    <nav aria-label="Quarter" className="mt-8 flex border-b border-line">
      {[null, 1, 2, 3, 4].map((q) => (
        <Link key={q} href={q ? `/goals/${goal.id}?q=${q}` : `/goals/${goal.id}`} scroll={false} aria-current={q === quarter ? "page" : undefined} className={`tab ${q === quarter ? "tab-current" : "text-muted"}`}>{q ? `Q${q}` : "All year"}</Link>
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
              <td>{r.start > now ? "Not started" : !r.periods ? "No target" : !quarter ? `${r.periodsMet} of ${r.periods} ${period}${r.periods === 1 ? "" : "s"}` : r.periodsMet ? "Met" : r.end < now ? "Not met" : "In progress"}</td>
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
        <ul>
          {goal.targets.map((t) => {
            const label = `${t.amount ? `${amountText(t.amount, unit)} per ${period}` : "No target, paused"}, from ${fullDate(t.startDate)}`;
            return <li key={t.id} className="flex min-h-11 items-center justify-between border-t border-line text-sm">{label}{goal.targets.length > 1 && goal.status !== "paused" && <DeleteTarget id={t.id} label={label} />}</li>;
          })}
        </ul>
        {goal.status === "paused" ? <p className="border-t border-line pt-3 text-sm text-muted">This goal is paused. Edit it and set it to Active to bring the target back.</p>
          : <TargetForm goalId={goal.id} unit={unit} period={period} options={results.map((r) => ({ start: r.start, name: periodName(r, period) }))} defaultStart={(results.find((r) => r.start > now) ?? results.at(-1)!).start} />}
      </section>

      <section aria-label="Ideas" className="mt-10">
        <h2 className="mb-2">Ideas</h2>
        <ul>{topSteps(goal.steps).map((s) => <IdeaRow key={s.id} idea={s} goal={logGoal(goal, now)} canLog={now >= range.from} />)}</ul>
        <AddStep goalId={goal.id} noun="idea" />
        <DroppedSteps steps={goal.steps} noun="ideas" />
      </section>
    </>
  );
}

function Steps({ goal, quarter }: { goal: Goal; quarter: number | null }) {
  const now = today();
  const progress = stepsProgress(goal.steps);
  const unplanned = topSteps(goal.steps).filter((s) => !stepQuarter(s, goal.steps, goal.year)).length;
  const shown = topSteps(goal.steps).filter((s) => !quarter || stepQuarter(s, goal.steps, goal.year) === quarter);

  return (
    <>
      <section aria-label="Progress" className="mt-6">
        <p className="font-mono">{progress.done} of {progress.total} steps done, {Math.round(progress.share * 100)}% overall</p>
        <ProgressBar share={progress.share} />
        <p className="mt-2 text-sm text-muted">{statusText(goal, now)}{unplanned > 0 && `, ${unplanned} not planned yet`}</p>
      </section>

      <QuarterTabs goal={goal} quarter={quarter} />
      <section aria-label="Steps">
        <h2 className="sr-only">Steps</h2>
        {!shown.length && <p className="py-4 text-muted">{quarter ? `No steps planned for Q${quarter}.` : "No steps yet. Add the first one below."}</p>}
        <StepList goal={goal} steps={shown} canReorder={!quarter} now={now} />
        {!quarter && <AddStep goalId={goal.id} />}
      </section>

      <DroppedSteps steps={goal.steps} noun="steps" />
    </>
  );
}

function DroppedSteps({ steps, noun }: { steps: Goal["steps"]; noun: string }) {
  const dropped = steps.filter((s) => s.droppedDate);
  if (!dropped.length) return null;
  return (
    <section aria-label={`Dropped ${noun}`} className="mt-10">
      <h2 className="mb-2">Dropped {noun}</h2>
      <ul>{dropped.map((s) => <li key={s.id} className="flex items-center justify-between border-t border-line text-muted"><span>{s.title}, dropped {fullDate(s.droppedDate!)}</span><RestoreStep id={s.id} title={s.title} /></li>)}</ul>
    </section>
  );
}
