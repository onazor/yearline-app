import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Filters } from "@/app/components/Filters";
import { Marks, periodMark } from "@/app/components/Marks";
import { requireLogin } from "@/lib/auth";
import { db } from "@/lib/db";
import { amountText, formatDate, formatNumber, resultText } from "@/lib/format";
import { findGoals, statusText, type Goal } from "@/lib/goals";
import { addUp, behindBy, periodResults, quarterOf, quarterShare, stepQuarter, stepShare, stepsProgress, today, topSteps, yearOf } from "@/lib/progress";
import { categories, goals } from "@/lib/schema";

export async function generateMetadata({ params }: PageProps<"/[year]">): Promise<Metadata> {
  return { title: (await params).year };
}

export default async function YearPage({ params, searchParams }: PageProps<"/[year]">) {
  await requireLogin();
  const { year } = await params;
  if (!/^20\d\d$/.test(year)) notFound();
  const { category = "", status = "" } = await searchParams;
  const now = today();
  const allGoals = await findGoals(eq(goals.year, Number(year)));
  const lastYearGoals = await db.$count(goals, eq(goals.year, Number(year) - 1));
  const shown = allGoals.filter((g) => (!category || g.category === category) && (!status || statusText(g, now) === status));

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <h1 className="lg:pb-1">{year}</h1>
        <div className="flex flex-1 flex-wrap gap-x-4">
          <Link href={`/goals/new?year=${year}`} className="link">New goal</Link>
          {allGoals.length > 0 && lastYearGoals > 0 && <Link href={`/${year}/start`} className="link">Bring goals forward from {Number(year) - 1}</Link>}
        </div>
        {allGoals.length > 0 && <Filters category={String(category)} status={String(status)} />}
      </div>
      {!allGoals.length && <p className="mt-6">No goals for {year} yet. {lastYearGoals > 0 && <Link href={`/${year}/start`} className="underline">Bring some forward from {Number(year) - 1}?</Link>}</p>}
      {allGoals.length > 0 && !shown.length && <p className="mt-6">No goals match these filters. <Link href={`/${year}`} className="underline">Show all goals</Link></p>}

      {/* the months stay visible while scrolling, a phone has quarter labels in each goal instead */}
      {shown.length > 0 && (
        <div aria-hidden className="year-row sticky top-14 z-1 mt-3 border-b border-control-border bg-paper text-sm text-muted max-lg:hidden">
          <div className="relative col-start-3 grid grid-cols-12 py-1.5">
            {Array.from({ length: 12 }, (_, i) => <span key={i}>{formatDate(`${year}-${String(i + 1).padStart(2, "0")}-01`, { month: "short" })}</span>)}
            {yearOf(now) === Number(year) && <span className="figures absolute bottom-0 -translate-x-1/2 rounded-t-[3px] bg-now px-1.5 py-0.5 font-bold whitespace-nowrap text-on-now" style={{ left: todayPosition(now) }}>{formatDate(now, { month: "short", day: "numeric" })}</span>}
          </div>
        </div>
      )}

      {categories.filter((c) => shown.some((g) => g.category === c)).map((c) => (
        <section key={c} aria-label={c} className="mt-8 lg:mt-0">
          <div className="year-row"><h2 className="pb-1 lg:pt-3">{c}</h2><div className="relative col-start-3 hidden lg:block"><TodayLine year={Number(year)} now={now} /></div></div>
          <ul>{shown.filter((g) => g.category === c).map((g) => <GoalRow key={g.id} goal={g} now={now} />)}</ul>
        </section>
      ))}
    </>
  );
}

const todayPosition = (now: string) => `${(quarterOf(now) - 1 + quarterShare(yearOf(now), quarterOf(now), now)) * 25}%`;

// the rows touch each other on a laptop, so this becomes one line through all goals
const TodayLine = ({ year, now }: { year: number; now: string }) => yearOf(now) === year && <span aria-hidden className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-now outline outline-ink/40" style={{ left: todayPosition(now) }} />;

function GoalRow({ goal, now }: { goal: Goal; now: string }) {
  const { cells, full, detail } = goal.type === "steps" ? stepsCells(goal, now) : repeatingCells(goal, now);
  const status = statusText(goal, now);
  return (
    <li className="year-row border-t border-line py-2 lg:py-0">
      <div className="lg:py-1 lg:pr-6"><Link href={`/goals/${goal.id}`} className="leading-snug font-semibold lg:text-[0.9375rem]">{goal.title}</Link></div>
      <div className="text-sm lg:py-1"><p className="figures font-semibold">{full}</p><p className="text-muted"><span className={status === "Behind" ? "font-semibold text-ink" : ""}>{status}</span>{detail}</p></div>
      <div className="relative grid grid-cols-4">
        {cells.map((cell, i) => (
          <Link key={i} href={`/goals/${goal.id}?q=${i + 1}`} prefetch={false} className="group min-h-11 py-1.5 pr-1.5 hover:no-underline">
            <Marks marks={cell.marks} round={goal.type === "steps"} />
            <span className="figures relative z-1 mt-0.5 block w-fit bg-paper pr-0.5 text-xs text-muted group-hover:text-ink group-hover:underline"><span className="lg:sr-only">Q{i + 1} </span>{cell.text}</span>
          </Link>
        ))}
        <TodayLine year={goal.year} now={now} />
      </div>
    </li>
  );
}

function repeatingCells(goal: Goal, now: string) {
  const results = periodResults(goal.year, goal.period!, goal.targets, goal.logs);
  const year = addUp(results);
  const behind = goal.status === "active" ? behindBy(results, now) : 0;
  const cells = [1, 2, 3, 4].map((q) => {
    const inQuarter = results.filter((r) => r.quarter === q);
    const r = addUp(inQuarter);
    const marks = inQuarter.map((p) => periodMark(p, now));
    if (r.logCount) return { marks, text: r.target ? `${formatNumber(r.total)} of ${formatNumber(r.target)}` : amountText(r.total, goal.unit!) };
    if (!r.target) return { marks, text: "No target" };
    return { marks, text: inQuarter[0].start > now ? `Target ${formatNumber(r.target)}` : "No entries" };
  });
  return { cells, full: resultText(year, goal.unit!), detail: `${behind ? ` by ${formatNumber(behind)}` : ""}, ${year.periodsMet} of ${year.periods} ${goal.period}s met` };
}

function stepsCells(goal: Goal, now: string) {
  const top = topSteps(goal.steps);
  const progress = stepsProgress(goal.steps);
  const cells = [1, 2, 3, 4].map((q) => {
    const inQuarter = top.filter((s) => stepQuarter(s, goal.steps, goal.year) === q);
    const marks = inQuarter.map((s) => ({ share: stepShare(s, goal.steps), started: quarterShare(goal.year, q, now) > 0 }));
    return { marks, text: inQuarter.length ? `${marks.filter((m) => m.share === 1).length} of ${amountText(inQuarter.length, "steps")}` : "No steps" };
  });
  const unplanned = top.filter((s) => !stepQuarter(s, goal.steps, goal.year)).length;
  return { cells, full: `${progress.done} of ${progress.total} steps`, detail: unplanned ? `, ${unplanned} not planned` : "" };
}
