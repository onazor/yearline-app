import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Filters } from "@/app/components/Filters";
import { requireLogin } from "@/lib/auth";
import { db } from "@/lib/db";
import { amountText, formatNumber, resultText } from "@/lib/format";
import { findGoals, statusText, type Goal } from "@/lib/goals";
import { addUp, periodResults, stepQuarter, stepShare, stepsProgress, today, topSteps } from "@/lib/progress";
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
        <div className="flex flex-1 flex-wrap gap-x-4 text-muted">
          <Link href={`/goals/new?year=${year}`} className="flex min-h-11 items-center underline">New goal</Link>
          {allGoals.length > 0 && lastYearGoals > 0 && <Link href={`/${year}/start`} className="flex min-h-11 items-center underline">Bring goals forward from {Number(year) - 1}</Link>}
        </div>
        {allGoals.length > 0 && <Filters category={String(category)} status={String(status)} />}
      </div>
      {!allGoals.length && <p className="mt-6">No goals for {year} yet. {lastYearGoals > 0 && <Link href={`/${year}/start`} className="underline">Bring some forward from {Number(year) - 1}?</Link>}</p>}
      {allGoals.length > 0 && !shown.length && <p className="mt-6">No goals match these filters. <Link href={`/${year}`} className="underline">Show all goals</Link></p>}

      {categories.filter((c) => shown.some((g) => g.category === c)).map((c) => (
        <section key={c} aria-label={c} className="mt-8 lg:mt-5">
          <div className="year-row pb-1">
            <h2 className="col-span-4 lg:col-span-1">{c}</h2>
            {/* on a phone, each cell has its own quarter label instead */}
            <span aria-hidden className="hidden text-sm text-muted lg:block">Full year</span>
            {[1, 2, 3, 4].map((q) => <span key={q} aria-hidden className="hidden text-sm text-muted lg:block">Q{q}</span>)}
          </div>
          <ul>{shown.filter((g) => g.category === c).map((g) => <GoalRow key={g.id} goal={g} now={now} />)}</ul>
        </section>
      ))}
    </>
  );
}

function GoalRow({ goal, now }: { goal: Goal; now: string }) {
  const { cells, full, detail } = goal.type === "steps" ? stepsCells(goal) : repeatingCells(goal, now);
  return (
    <li className="year-row border-t border-line py-1.5 lg:py-1">
      <div className="col-span-4 lg:col-span-1 lg:pr-4">
        <Link href={`/goals/${goal.id}`} className="leading-snug font-semibold lg:text-sm">{goal.title}</Link>
      </div>
      <div className="col-span-4 text-sm lg:col-span-1"><p className="font-mono">{full}</p><p className="text-muted">{statusText(goal, now)}, {detail}</p></div>
      {cells.map((cell, i) => (
        <Link key={i} href={`/goals/${goal.id}?q=${i + 1}`} prefetch={false} className="min-h-11 pr-1 lg:min-h-0 text-sm">
          <span className="block text-muted lg:sr-only">Q{i + 1} </span>
          <span className={`font-mono text-xs ${cell.muted ? "text-muted" : ""}`}>{cell.text}</span>
        </Link>
      ))}
    </li>
  );
}

function repeatingCells(goal: Goal, now: string) {
  const results = periodResults(goal.year, goal.period!, goal.targets, goal.logs);
  const year = addUp(results);
  const cells = [1, 2, 3, 4].map((q) => {
    const inQuarter = results.filter((r) => r.quarter === q);
    const r = addUp(inQuarter);
    if (r.logCount) return { text: r.target ? `${formatNumber(r.total)} of ${formatNumber(r.target)}` : amountText(r.total, goal.unit!), muted: false };
    if (!r.target) return { text: "No target", muted: true };
    return { text: inQuarter[0].start > now ? `Target ${formatNumber(r.target)}` : "No entries", muted: true };
  });
  return { cells, full: resultText(year, goal.unit!), detail: `${year.periodsMet} of ${year.periods} ${goal.period}s met` };
}

function stepsCells(goal: Goal) {
  const top = topSteps(goal.steps);
  const progress = stepsProgress(goal.steps);
  const cells = [1, 2, 3, 4].map((q) => {
    const inQuarter = top.filter((s) => stepQuarter(s, goal.steps, goal.year) === q);
    if (!inQuarter.length) return { text: "None", muted: true };
    return { text: `${inQuarter.filter((s) => stepShare(s, goal.steps) === 1).length} of ${inQuarter.length} step${inQuarter.length === 1 ? "" : "s"}`, muted: false };
  });
  const unplanned = top.filter((s) => !stepQuarter(s, goal.steps, goal.year)).length;
  return { cells, full: `${progress.done} of ${progress.total} steps`, detail: unplanned ? `${unplanned} not planned` : "all planned" };
}
