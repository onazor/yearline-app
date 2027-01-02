import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AddStep } from "@/app/components/AddStep";
import { CategoryName } from "@/app/components/CategoryName";
import { FinishBy } from "@/app/components/FinishBy";
import { Tick } from "@/app/components/FoodTags";
import { IdeaRow } from "@/app/components/IdeaRow";
import { LogRow } from "@/app/components/LogRow";
import { ProgressBar } from "@/app/components/ProgressBar";
import { QuickLog } from "@/app/components/QuickLog";
import { RestoreStep } from "@/app/components/RestoreStep";
import { SourceButton } from "@/app/components/SourceButton";
import { StepList } from "@/app/components/StepList";
import { StatusTag } from "@/app/components/StatusTag";
import { DeleteTarget, TargetForm, YearTargetForm } from "@/app/components/TargetForm";
import { requireLogin } from "@/lib/auth";
import { findCategories } from "@/lib/expenses";
import { amountText, formatDate, formatNumber, fullDate, periodName, resultText, targetText, unitFor } from "@/lib/format";
import { readSource, sourceText } from "@/lib/goal-source";
import { findGoals, followsPlan, goalResults, isList, logGoal, newestLog, notPlanned, statusText, yearResult, yearTotal, type Goal } from "@/lib/goals";
import { addUp, behindBy, finishedDate, isYearly, logDateRange, logQuarter, periodStarts, quarterMonths, quarterOf, startOptions, stepDoneDate, stepQuarter, stepsProgress, targetOn, today, topSteps } from "@/lib/progress";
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

  const source = readSource(goal.source);
  const sourceName = source && sourceText(source, source.kind === "expenses" ? await findCategories().catch(() => []) : []);

  return (
    <div className="page">
      <p className="text-sm text-muted"><Link href={`/${goal.year}`} className="link">{goal.year}</Link></p>
      <div className="flex items-start justify-between gap-4"><h1>{goal.title}</h1><Link href={`/goals/${goal.id}/edit`} aria-label="Edit goal" className="link">Edit</Link></div>
      {goal.type === "repeating" ? <Repeating goal={goal} quarter={quarter} sourceName={sourceName} /> : <Steps goal={goal} quarter={quarter} />}
    </div>
  );
}

// how much is done, with the first number large, such as "3 of 12 runs this month"
function Amount({ text, share, children }: { text: string; share: number | null; children?: React.ReactNode }) {
  const [first, ...rest] = text.split(" ");
  return (
    <div className="min-w-0 text-sm">
      <p><span className="text-2xl font-bold tracking-tight tabular-nums">{first}</span> {rest.join(" ")}{children}</p>
      {share !== null && <ProgressBar share={share} className="mt-1.5 h-1.5" />}
    </div>
  );
}

// a line with a name on the left and its value on the right
function Property({ name, children }: { name: string; children: React.ReactNode }) {
  return <div className="flex gap-3 py-1.5 text-sm"><dt className="w-24 shrink-0 text-muted sm:w-36">{name}</dt><dd className="min-w-0 flex-1">{children}</dd></div>;
}

function QuarterTabs({ goal, quarter }: { goal: Goal; quarter: number | null }) {
  return (
    <nav aria-label="Quarter" className="mt-6 flex border-b border-line">
      {[null, 1, 2, 3, 4].map((q) => (
        <Link key={q} href={q ? `/goals/${goal.id}?q=${q}` : `/goals/${goal.id}`} scroll={false} aria-current={q === quarter ? "page" : undefined} className={`tab ${q === quarter ? "tab-current" : "text-muted"}`}>{q ? `Q${q}` : "All year"}</Link>
      ))}
    </nav>
  );
}

function Repeating({ goal, quarter, sourceName }: { goal: Goal; quarter: number | null; sourceName: string | null }) {
  const now = today();
  const period = goal.period!;
  const unit = goal.unit!;
  const results = goalResults(goal);
  const year = yearResult(goal);
  const list = isList(goal);
  const unplanned = notPlanned(goal);
  const yearly = isYearly(goal.targets);
  const firstDay = periodStarts(goal.year, period)[0];
  const target = targetOn(goal.targets, now > firstDay ? now : firstDay);
  // a target is not in use when the next one starts by the first counted day
  const inUse = goal.targets.filter((t, i) => !goal.targets[i + 1] || goal.targets[i + 1].startDate > firstDay);
  const finished = results.filter((r) => r.end < now);
  const behind = behindBy(results, now);
  const planned = addUp(finished).target;
  const current = results.find((r) => r.start <= now && now <= r.end);
  const range = logDateRange(goal.year, period);
  const logs = goal.logs.filter((l) => !quarter || logQuarter(l.date, goal.year, period) === quarter);

  const form = logGoal(goal, now);

  // the logs of each week, month, or quarter, newest first, and older ones are closed after about ten logs
  const groups = results.toReversed().map((result) => ({ result, logs: logs.filter((l) => l.date >= result.start && l.date <= result.end) })).filter((g) => g.logs.length);
  const isShown = ({ result }: (typeof groups)[number]) => logs.filter((l) => l.date > result.end).length < 10;
  const older = groups.filter((g) => !isShown(g));
  const olderCount = older.flatMap((g) => g.logs).length;

  const logGroup = ({ result, logs }: (typeof groups)[number]) => (
    <li key={result.start} className="row py-3">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-x-3">
        <h3 className="font-semibold">{result === current ? <>This {period}<span className="ml-2 text-sm font-normal text-muted">{periodName(result, period)}</span></> : periodName(result, period)}</h3>
        <p className={`text-sm ${result.met && !yearly ? "rounded-full bg-(--tag-green) px-2 leading-6 text-(--tag-green-ink)" : "text-muted"}`}>{resultText(yearly ? { ...result, target: 0 } : result, unit)}{result.met && !yearly && ", achieved"}</p>
      </div>
      <ul>{logs.map((log) => <LogRow key={log.id} log={log} goal={form} />)}</ul>
    </li>
  );

  // all year shows one row per quarter, and a quarter shows one row per week, month, or quarter
  const rows = quarter ? results.filter((r) => r.quarter === quarter).map((r) => ({ name: periodName(r, period), start: r.start, end: r.end, periodsMet: r.met ? 1 : 0, periods: r.target > 0 ? 1 : 0, total: r.total, target: r.target, logCount: r.logCount }))
    : [1, 2, 3, 4].map((n) => { const inQuarter = results.filter((r) => r.quarter === n); return { name: `Q${n}`, start: inQuarter[0].start, end: inQuarter.at(-1)!.end, ...addUp(inQuarter) }; });

  return (
    <>
      <section aria-label="Progress" className="mt-2">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm"><CategoryName name={goal.category} /><StatusTag status={statusText(goal, now)} />{planned > 0 && <span className="text-muted">{behind ? `${formatNumber(behind)} short of` : "The plan was"} {amountText(planned, unit)} by {formatDate(finished.at(-1)!.end)}</span>}</div>
        <div className="mt-5 grid gap-x-10 gap-y-4 sm:grid-cols-2">
          {current && !yearly && <Amount text={`${resultText(current, unit)} this ${period}`} share={current.target > 0 ? current.total / current.target : null} />}
          <Amount text={`${resultText(year, unit)} this year`} share={year.target > 0 ? year.total / year.target : null}>{!yearly && <span className="text-muted">, {year.periodsMet} of {year.periods} {period}s met</span>}</Amount>
        </div>
        <div className="mt-4">{form.source ? <SourceButton left kind={form.source} /> : now >= range.from ? <QuickLog left goal={form} newest={newestLog(goal)} canLogToday={now <= range.to} /> : <div className="flex flex-wrap items-center gap-x-3 text-sm"><button disabled className="button min-w-14 bg-hover">{unit === "PHP" ? "Log" : "+1"}</button><span className="text-muted">Opens on {formatDate(range.from, { month: "long", day: "numeric", year: "numeric" })}</span></div>}</div>
        <dl className="mt-4 border-t border-line pt-2">
          <Property name="Target">
            <details>
              <summary className="toggle -my-1.5 -ml-1 list-none gap-2 text-ink [&::-webkit-details-marker]:hidden">{target ? (list ? `${amountText(yearTotal(goal), unit)} per year${yearly || inUse.length > 1 ? "" : `, ${formatNumber(target)} per ${period}`}` : targetText(target, unit, period, goal.year)) : "No target now"}<span className="text-muted underline decoration-control-border underline-offset-4">Change</span></summary>
              <div className="mt-3 rounded-md bg-sidebar p-3">
                {!list && inUse.length > 1 && <ul className="mb-3">
                  {inUse.map((t, i) => {
                    const label = `${t.amount ? targetText(t.amount, unit, period, goal.year) : "No target, paused"}, from ${fullDate(t.startDate)}`;
                    return <li key={t.id} className="flex items-center justify-between">{label}{i > 0 && goal.status !== "paused" && <DeleteTarget id={t.id} label={label} />}</li>;
                  })}
                </ul>}
                {goal.status === "paused" ? <p className="text-muted">This goal is paused. Edit it and set it to Active to bring the target back.</p>
                  : list ? <YearTargetForm key={yearTotal(goal)} goalId={goal.id} unit={unit} year={goal.year} total={yearTotal(goal)} />
                  : <TargetForm goalId={goal.id} unit={unit} period={period} yearly={yearly} amount={yearly ? yearTotal(goal) : target} options={startOptions(goal.year, period, now)} targetStarts={inUse.map((t) => t.startDate)} now={now} />}
              </div>
            </details>
          </Property>
          <Property name="Counts from"><span className="-my-3 flex min-h-11 flex-wrap items-center desk:-my-1 desk:min-h-7">{sourceName ?? "Logs on this page"} <Link href={`/goals/${goal.id}/edit#source`} className="link ml-1">{sourceName ? "Change" : "Connect"}</Link></span></Property>
          {unplanned > 0 && <Property name="Planning">{amountText(unplanned, unit)} not planned yet</Property>}
          {goal.notes && <Property name="Notes"><span className="whitespace-pre-wrap">{goal.notes}</span></Property>}
        </dl>
      </section>

      <QuarterTabs goal={goal} quarter={quarter} />
      {list ? <NamedList goal={goal} quarter={quarter} now={now} /> : <>
        <table className="mt-3 w-full text-left text-sm">
          <caption className="sr-only">Results for {quarter ? `Q${quarter}` : "the year"}</caption>
          <thead className="bg-(--table-head) text-base text-white sm:text-xl"><tr>{[quarter ? "Period" : "Quarter", "Result", "Target met"].map((name) => <th key={name} className="px-2 py-1 font-bold">{name}</th>)}</tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.start} className="border-b border-line hover:bg-sidebar">
                <th className="px-2 py-2 font-medium">{r.name}</th>
                <td className={`border-l border-line px-2 ${r.logCount ? "" : "text-muted"}`}>{r.logCount ? resultText(r, unit) : r.start > now ? `Target ${amountText(r.target, unit)}` : "No entries"}</td>
                <td className={`border-l border-line px-2 ${r.periods > 0 && r.periodsMet === r.periods ? "bg-(--tag-green) font-medium text-(--tag-green-ink)" : r.start > now ? "text-muted" : ""}`}>{r.periods > 0 && r.periodsMet === r.periods && <Tick className="mr-1 inline size-3" />}{r.start > now ? "Not started" : !r.periods ? "No target" : !quarter ? `${r.periodsMet} of ${r.periods} ${period}${r.periods === 1 ? "" : "s"}` : r.periodsMet ? "Met" : r.end < now ? "Not met" : "In progress"}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <section aria-label="Logs" className="mt-10">
          <h2 className="mb-2">{quarter ? `Logs in Q${quarter}` : "All logs"}</h2>
          {!logs.length && <p className="text-muted">No entries yet.</p>}
          <ul>{groups.filter(isShown).map(logGroup)}</ul>
          {olderCount > 0 && <details><summary className="toggle list-item content-center">Show {olderCount} older {olderCount === 1 ? "log" : "logs"}</summary><ul>{older.map(logGroup)}</ul></details>}
        </section>

        <section aria-label="Ideas" className="mt-10">
          <h2 className="mb-2">Ideas</h2>
          <ul>{topSteps(goal.steps).filter((s) => !s.doneDate).map((s) => <IdeaRow key={s.id} idea={s} goal={logGoal(goal, now)} noun="idea" canLog={now >= range.from} canPlan={false} />)}</ul>
          <AddStep goalId={goal.id} noun="idea" hasLink />
          <DroppedSteps steps={goal.steps} noun="ideas" />
        </section>
      </>}
    </>
  );
}

// the finished and planned things of each quarter, then the ones without a quarter
function NamedList({ goal, quarter, now }: { goal: Goal; quarter: number | null; now: string }) {
  const unit = goal.unit!;
  const noun = unitFor(1, unit);
  const heading = unit.charAt(0).toUpperCase() + unit.slice(1);
  const results = goalResults(goal);
  const open = topSteps(goal.steps).filter((s) => !s.doneDate);
  const form = logGoal(goal, now);
  const ideaRow = (s: Goal["steps"][number]) => <IdeaRow key={s.id} idea={s} goal={form} noun={noun} canLog={now >= form.firstDate} canPlan />;

  return (
    <section aria-label={heading}>
      <h2 className="sr-only">{heading}</h2>
      {(quarter ? [quarter] : [1, 2, 3, 4]).map((q) => {
        const inQuarter = results.filter((r) => r.quarter === q);
        const total = addUp(inQuarter);
        const met = total.target > 0 && total.total >= total.target;
        const isNow = inQuarter[0].start <= now && now <= inQuarter.at(-1)!.end;
        // logs are newest first, and a list reads better from the oldest
        const logs = goal.logs.filter((l) => logQuarter(l.date, goal.year, goal.period!) === q).toReversed();
        return (
          <section key={q} aria-label={`Q${q}`} className="row py-3">
            <div className="mb-1 flex flex-wrap items-center justify-between gap-x-3">
              <h3 className="font-semibold">Q{q}<span className="ml-2 text-sm font-normal text-muted">{quarterMonths[q - 1]}{isNow && ", now"}</span></h3>
              <p className={`text-sm ${met ? "rounded-full bg-(--tag-green) px-2 leading-6 text-(--tag-green-ink)" : "text-muted"}`}>{followsPlan(goal) && !total.target ? "None planned" : resultText(total, unit)}{met && ", achieved"}</p>
            </div>
            <ul>
              {logs.map((log) => ({ log, idea: goal.steps.find((s) => s.id === log.stepId) })).map(({ log, idea }) => <LogRow key={log.id} log={log} goal={form} idea={idea} name={idea?.title || log.note || `${heading.replace(/s$/, "")} without a title`} />)}
              {open.filter((s) => s.plannedQuarter === q).map(ideaRow)}
            </ul>
            <AddStep goalId={goal.id} quarter={q} noun={noun} quiet hasLink hasLocation={!!form.places} />
          </section>
        );
      })}
      {!quarter && (
        <section aria-label="No quarter yet" className="py-3">
          <h3 className="mb-1 font-semibold">No quarter yet</h3>
          <ul>{open.filter((s) => !s.plannedQuarter).map(ideaRow)}</ul>
          <AddStep goalId={goal.id} noun={noun} quiet hasLink hasLocation={!!form.places} />
        </section>
      )}
      <DroppedSteps steps={goal.steps} noun={unit} />
    </section>
  );
}

function Steps({ goal, quarter }: { goal: Goal; quarter: number | null }) {
  const now = today();
  const progress = stepsProgress(goal.steps);
  const unplanned = topSteps(goal.steps).filter((s) => !stepQuarter(s, goal.steps, goal.year)).length;
  const finished = finishedDate(goal.steps);
  const late = goal.finishBy ? topSteps(goal.steps).filter((s) => (s.plannedQuarter ?? 0) > goal.finishBy! && !stepDoneDate(s, goal.steps)).length : 0;
  const shown = topSteps(goal.steps).filter((s) => !quarter || stepQuarter(s, goal.steps, goal.year) === quarter);

  return (
    <>
      <section aria-label="Progress" className="mt-2">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm"><CategoryName name={goal.category} /><StatusTag status={statusText(goal, now)} />{finished && <span className="text-muted">Finished in Q{quarterOf(finished)}, {fullDate(finished)}</span>}</div>
        <div className="mt-5"><Amount text={`${progress.done} of ${progress.total} steps done`} share={progress.share}><span className="text-muted">, {Math.round(progress.share * 100)}% overall</span></Amount></div>
        <dl className="mt-4 border-t border-line pt-2">
          <Property name="Finish by"><FinishBy goalId={goal.id} finishBy={goal.finishBy} />{late > 0 && <span className="ml-2 text-muted">{amountText(late, "steps")} planned after Q{goal.finishBy}</span>}</Property>
          {unplanned > 0 && <Property name="Planning">{unplanned} not planned yet</Property>}
          {goal.notes && <Property name="Notes"><span className="whitespace-pre-wrap">{goal.notes}</span></Property>}
        </dl>
      </section>

      <QuarterTabs goal={goal} quarter={quarter} />
      <section aria-label="Steps">
        <h2 className="sr-only">Steps</h2>
        {!shown.length && <p className="py-4 text-muted">{quarter ? `No steps planned for Q${quarter}.` : "No steps yet. Add the first one below."}</p>}
        <StepList goal={goal} steps={shown} canReorder={!quarter} now={now} />
        <AddStep key={quarter} goalId={goal.id} quarter={quarter} />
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
      <ul>{dropped.map((s) => <li key={s.id} className="row flex items-center justify-between text-muted"><span>{s.title}, dropped {fullDate(s.droppedDate!)}</span><RestoreStep id={s.id} title={s.title} /></li>)}</ul>
    </section>
  );
}
