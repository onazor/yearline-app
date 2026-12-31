import Link from "next/link";
import { amountText, formatDate, targetText } from "@/lib/format";
import type { Goal } from "@/lib/goals";
import { lastTarget, quarterMonths, stepQuarter, topSteps } from "@/lib/progress";
import type { Job } from "./CareerLine";
import { CategoryIcon } from "./CategoryName";
import { PlanStep } from "./PlanStep";
import { Profile, type ProfileInfo } from "./Profile";
import { ProgressBar } from "./ProgressBar";
import { TodaySummary } from "./TodaySummary";
import { WrappedLink } from "./WrappedLink";

// Home before a year starts: what is planned for each quarter, and the steps that still need one
export function NextYear({ goals, year, now, profile, jobs }: { goals: Goal[]; year: number; now: string; profile: ProfileInfo; jobs: Job[] }) {
  const days = (Date.parse(`${year}-01-01`) - Date.parse(now)) / 86_400_000;
  const all = goals.flatMap((goal) => topSteps(goal.steps).map((step) => ({ goal, step, quarter: stepQuarter(step, goal.steps, year) })));
  const steps = all.filter((s) => s.goal.type === "steps");
  const planned = steps.filter((s) => s.quarter).length;
  const toPlan = goals.filter((g) => g.type === "steps").map((goal) => ({ goal, open: steps.filter((s) => s.goal === goal && !s.quarter), hasSteps: steps.some((s) => s.goal === goal) })).filter((g) => g.open.length || !g.hasSteps);
  const repeating = goals.filter((g) => g.type === "repeating");

  return (
    <>
      <Profile profile={profile} jobs={jobs} now={now} title={`${days === 1 ? "1 day" : `${days} days`} until ${year}`}>
        <div className="mb-2 basis-full"><p className="text-muted">{formatDate(now, { weekday: "long", month: "long", day: "numeric", year: "numeric" })}</p>{steps.length > 0 && <div className="mt-3 max-w-sm"><p>{planned} of {amountText(steps.length, "steps")} {steps.length === 1 ? "has" : "have"} a quarter</p><ProgressBar share={planned / steps.length} className="mt-1.5" /></div>}</div>
      </Profile>
      <div className="mx-auto max-w-6xl px-4 sm:px-8">
        <WrappedLink now={now} />
        <TodaySummary now={now} />

        <section aria-label="Plan by quarter" className="mt-8">
          <div className="mb-2 flex items-center justify-between gap-4"><h2>Your plan for {year}</h2><Link href={`/${year}`} className="link">See the full year</Link></div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((q) => {
              const inQuarter = all.filter((s) => s.quarter === q);
              // one more than five is shown in full, because "1 more" takes the same space
              const shown = inQuarter.length > 6 ? inQuarter.slice(0, 5) : inQuarter;
              return (
                <section key={q} aria-label={`Q${q}`} className="border-line pb-4 lg:not-first:border-l">
                  <Link href={`/${year}/q${q}`} className="flex min-h-11 items-center gap-2 bg-(--table-head) px-3 text-white hover:underline desk:min-h-9"><h3 className="text-xl font-bold">Q{q}</h3><span className="text-sm">{quarterMonths[q - 1]}</span></Link>
                  {!shown.length && <p className="px-3 pt-3 text-sm text-muted">Nothing planned yet</p>}
                  <ul className="px-3 pt-1">
                    {shown.map(({ goal, step }) => (
                      <li key={step.id} className="flex gap-2 pt-2 text-sm">
                        <CategoryIcon name={goal.category} className="mt-0.5 size-4" />
                        <div className="min-w-0"><p className="leading-snug font-medium wrap-anywhere">{step.title}</p><Link href={`/goals/${goal.id}`} className="block truncate py-0.5 text-xs leading-5 text-muted hover:underline">{goal.title}</Link></div>
                      </li>
                    ))}
                  </ul>
                  {shown.length < inQuarter.length && <Link href={`/${year}/q${q}`} className="link mx-3">{inQuarter.length - shown.length} more</Link>}
                </section>
              );
            })}
          </div>
        </section>

        <div className="mt-6 grid grid-cols-1 gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,1fr)_21rem]">
          <section aria-label="Choose quarters">
            <h2 className="row pb-1.5">Steps to plan</h2>
            {!toPlan.length && <p className="pt-3 text-muted">{steps.length ? `Every step has a quarter. You are ready for ${year}.` : "No goals with steps yet."}</p>}
            {/* the first goal is open, and the next one opens when it is done */}
            {toPlan.map(({ goal, open, hasSteps }, i) => (
              <details key={goal.id} open={i === 0} className="group row">
                <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2.5 py-1.5 hover:bg-sidebar desk:min-h-10 [&::-webkit-details-marker]:hidden">
                  <CategoryIcon name={goal.category} />
                  <span className="min-w-0 flex-1 leading-snug font-medium">{goal.title}</span>
                  <span className="shrink-0 text-sm text-muted">{hasSteps ? `${open.length} to plan${goal.finishBy ? ` by Q${goal.finishBy}` : ""}` : "No steps yet"}</span>
                  <svg aria-hidden viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" className="size-3 shrink-0 text-muted transition-transform group-open:rotate-180 motion-reduce:transition-none"><path d="M2.5 4.5l3.5 3.5 3.5-3.5" /></svg>
                </summary>
                <div className="pb-2 pl-7">
                  <ul>{open.map(({ step }) => <PlanStep key={step.id} id={step.id} title={step.title} finishBy={goal.finishBy} />)}</ul>
                  <Link href={`/goals/${goal.id}`} className="link">{hasSteps ? "Open goal" : "Open goal to add steps"}<span className="sr-only">, {goal.title}</span></Link>
                </div>
              </details>
            ))}
          </section>

          {repeating.length > 0 && (
            <section aria-label="Ready to start">
              <h2 className="row pb-1.5">Starting January 1</h2>
              <ul>
                {repeating.map((g) => (
                  <li key={g.id} className="row flex gap-2.5 py-2">
                    <CategoryIcon name={g.category} className="mt-0.5 size-4.5" />
                    <div className="min-w-0"><Link href={`/goals/${g.id}`} className="title-link leading-snug">{g.title}</Link><p className="text-sm text-muted">{targetText(lastTarget(g.targets)?.amount ?? 0, g.unit!, g.period!, g.year)}</p></div>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </>
  );
}
