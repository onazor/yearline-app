import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CategoryRow } from "@/app/components/CategoryRow";
import { Filters } from "@/app/components/Filters";
import { ProgressBar } from "@/app/components/ProgressBar";
import { StatusTag } from "@/app/components/StatusTag";
import { YearLine } from "@/app/components/YearLine";
import { requireLogin } from "@/lib/auth";
import { db } from "@/lib/db";
import { amountText, formatNumber, resultText } from "@/lib/format";
import { findGoals, followsPlan, goalResults, notPlanned, statusText, yearResult, type Goal } from "@/lib/goals";
import { addUp, isYearly, quarterOf, stepQuarter, stepShare, stepsProgress, today, topSteps, yearOf } from "@/lib/progress";
import { categories, goals } from "@/lib/schema";
import { wrappedIsOut } from "@/lib/wrapped";
import { PlusIcon } from "@/app/components/Icon";

const statuses = ["On track", "Behind", "Not started", "Done", "Paused", "Dropped"];

export async function generateMetadata({ params }: PageProps<"/[year]">): Promise<Metadata> {
  return { title: (await params).year };
}

export default async function YearPage({ params, searchParams }: PageProps<"/[year]">) {
  await requireLogin();
  const { year } = await params;
  if (!/^20\d\d$/.test(year)) notFound();
  const query = await searchParams;
  // "?category=Health,Career" shows the goals of both
  const category = query.category ? String(query.category).split(",") : [];
  const status = query.status ? String(query.status).split(",") : [];
  const now = today();
  const allGoals = await findGoals(eq(goals.year, Number(year)));
  const lastYearGoals = await db.$count(goals, eq(goals.year, Number(year) - 1));
  const shown = allGoals.filter((g) => (!category.length || category.includes(g.category)) && (!status.length || status.includes(statusText(g, now))));
  // the top is about the whole year, so the filters do not change it
  const allCells = allGoals.filter((g) => g.status !== "dropped").map((g) => goalCells(g, now).cells);
  const quarters = [0, 1, 2, 3].map((i) => ({ planned: allCells.filter((cells) => cells[i].planned).length, met: allCells.filter((cells) => cells[i].achieved).length }));
  const statusCounts = statuses.map((name) => ({ name, count: allGoals.filter((g) => statusText(g, now) === name).length })).filter((s) => s.count);

  return (
    <>
      {/* one row on a wide screen. Otherwise the line goes under the year and the button */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-5 xl:flex-nowrap xl:gap-x-8">
        <div>
          <h1 className="tracking-tight sm:text-[2.75rem] sm:leading-none">{year}</h1>
          <p className="mt-1 text-sm text-muted">{allGoals.length > 0 && `${allGoals.length} ${allGoals.length === 1 ? "goal" : "goals"}, `}{daysText(Number(year), now)}</p>
        </div>
        {allGoals.length > 0 && <YearLine year={Number(year)} now={now} quarters={quarters} />}
        <Link href={`/goals/new?year=${year}`} className="button button-primary shrink-0 max-xl:order-1"><PlusIcon />New goal</Link>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        {allGoals.length > 0 && <Filters selected={{ category, status }} />}
        {wrappedIsOut(Number(year), now) && <Link href={`/${year}/wrapped`} className="link">Play {year} Wrapped</Link>}
        {allGoals.length > 0 && lastYearGoals > 0 && <Link href={`/${year}/start`} className="link">Bring goals forward from {Number(year) - 1}</Link>}
        {allGoals.length > 0 && (
          <ul aria-label="Goals by status" className="flex flex-wrap gap-x-4 sm:ml-auto">
            {statusCounts.map(({ name, count }) => <li key={name}><Link href={`/${year}?${new URLSearchParams({ ...(category.length && { category: category.join(",") }), status: name })}`} scroll={false} className="flex min-h-11 items-center gap-1.5 text-sm hover:underline desk:min-h-7"><StatusTag status={name} /> <span className="font-medium tabular-nums">{count}</span></Link></li>)}
          </ul>
        )}
      </div>
      {!allGoals.length && <p className="mt-6">No goals for {year} yet. {lastYearGoals > 0 && <Link href={`/${year}/start`} className="underline">Bring some forward from {Number(year) - 1}?</Link>}</p>}
      {allGoals.length > 0 && !shown.length && <p className="mt-6">No goals match these filters. <Link href={`/${year}`} className="underline">Show all goals</Link></p>}

      {/* the column names stay visible while scrolling, a phone has quarter labels in each goal instead */}
      {shown.length > 0 && (
        <div aria-hidden className="year-row table-head mt-3">
          {["Goal", "Status", "Full year", "Q1", "Q2", "Q3", "Q4"].map((name, i) => <span key={name} className={i ? "cell lg:border-transparent lg:py-1" : "px-2 py-1"}>{name}{yearOf(now) === Number(year) && name === `Q${quarterOf(now)}` && <span className="ml-1 text-xs font-normal">Now</span>}</span>)}
        </div>
      )}

      {categories.filter((c) => shown.some((g) => g.category === c)).map((c) => {
        const inCategory = shown.filter((g) => g.category === c);
        return (
          <section key={c} aria-label={c} className="mt-8 lg:mt-0">
            <CategoryRow goals={inCategory} now={now} row="year-row" />
            <ul>{inCategory.map((g) => <GoalRow key={g.id} goal={g} now={now} />)}</ul>
          </section>
        );
      })}
    </>
  );
}

function daysText(year: number, now: string) {
  if (yearOf(now) > year) return "finished";
  const days = (Date.parse(yearOf(now) < year ? `${year}-01-01` : `${year}-12-31`) - Date.parse(now)) / 86_400_000;
  const text = `${days} ${days === 1 ? "day" : "days"}`;
  return yearOf(now) < year ? `starts in ${text}` : days ? `${text} left` : "last day";
}

const goalCells = (goal: Goal, now: string) => (goal.type === "steps" ? stepsCells(goal) : repeatingCells(goal, now));

function GoalRow({ goal, now }: { goal: Goal; now: string }) {
  const { cells, full, share, detail } = goalCells(goal, now);
  return (
    <li className="year-row row gap-x-3 py-3 text-sm max-lg:flex max-lg:flex-wrap max-lg:items-center lg:gap-x-0 lg:py-0 lg:hover:bg-sidebar">
      <div className="max-lg:mb-1 max-lg:basis-full lg:py-1.5 lg:pr-3 lg:pl-2"><Link href={`/goals/${goal.id}`} className="title-link leading-snug max-lg:text-base">{goal.title}</Link></div>
      <div className="cell"><StatusTag status={statusText(goal, now)} /></div>
      <div className="cell max-lg:flex-1 lg:py-1">
        <p>{full}</p>
        <ProgressBar share={share} className="my-0.5" />
        {detail && <p className="text-xs text-muted">{detail}</p>}
      </div>
      <div className="max-lg:mt-1 max-lg:-ml-1.5 max-lg:grid max-lg:w-[calc(100%+0.75rem)] max-lg:flex-none max-lg:grid-cols-4 max-lg:gap-0.5 lg:contents">
        {cells.map((cell, i) => (
          <Link key={i} href={`/goals/${goal.id}?q=${i + 1}`} prefetch={false} className={`cell relative min-h-11 max-lg:rounded-sm max-lg:px-1.5 max-lg:py-1 ${cell.achieved ? "bg-(--tag-green) text-(--tag-green-ink) hover:brightness-95 lg:pr-5" : `hover:bg-hover ${cell.muted ? "text-muted" : ""}`}`}>
            <span className={`block text-xs lg:sr-only ${cell.achieved ? "" : "text-muted"}`}>Q{i + 1} </span>
            {/* a quarter without a plan shows a dash, and quarters after the goal should be finished stay empty */}
            <span className={("over" in cell && cell.over) || cell.empty ? "sr-only" : "text-xs"}>{cell.text}</span>{cell.empty && !("over" in cell && cell.over) && <span aria-hidden className="text-xs">–</span>}
            {/* the color is never the only sign */}
            {cell.achieved && <><span className="sr-only">, achieved</span><svg aria-hidden viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" className="absolute top-1.5 right-1.5 size-3 lg:top-2.5"><path d="M2.5 6.5l2.5 2.5 4.5-5.5" /></svg></>}
          </Link>
        ))}
      </div>
    </li>
  );
}

// large amounts leave out the cents, because a quarter is a narrow column
const short = (amount: number) => (Math.abs(amount) >= 1000 ? Math.trunc(amount) : amount);

function repeatingCells(goal: Goal, now: string) {
  const results = goalResults(goal);
  const year = yearResult(goal);
  const unplanned = notPlanned(goal);
  const cells = [1, 2, 3, 4].map((q) => {
    const inQuarter = results.filter((r) => r.quarter === q);
    const r = addUp(inQuarter);
    if (r.logCount) return { text: r.target ? `${formatNumber(short(r.total))} of ${formatNumber(short(r.target))}` : amountText(r.total, goal.unit!), muted: false, empty: false, planned: r.target > 0, achieved: r.target > 0 && r.total >= r.target };
    if (!r.target) return { text: followsPlan(goal) ? "None planned" : "No target", muted: true, empty: true, planned: false, achieved: false };
    return { text: inQuarter[0].start > now ? `Target ${formatNumber(r.target)}` : "No entries", muted: true, empty: false, planned: true, achieved: false };
  });
  return { cells, full: resultText(year, goal.unit!), share: year.target ? year.total / year.target : 0, detail: isYearly(goal.targets) ? (unplanned ? `${unplanned} not planned` : "") : `${year.periodsMet} of ${year.periods} ${goal.period}s met` };
}

function stepsCells(goal: Goal) {
  const top = topSteps(goal.steps);
  const progress = stepsProgress(goal.steps);
  const cells = [1, 2, 3, 4].map((q) => {
    const inQuarter = top.filter((s) => stepQuarter(s, goal.steps, goal.year) === q);
    const done = inQuarter.filter((s) => stepShare(s, goal.steps) === 1).length;
    return inQuarter.length ? { text: `${done} of ${amountText(inQuarter.length, "steps")}`, muted: false, empty: false, planned: true, achieved: done === inQuarter.length } : { text: "No steps", muted: true, empty: true, planned: false, achieved: false, over: q > (goal.finishBy ?? 4) };
  });
  const unplanned = top.filter((s) => !stepQuarter(s, goal.steps, goal.year)).length;
  return { cells, full: `${progress.done} of ${progress.total} steps`, share: progress.share, detail: [goal.finishBy && `Finish by Q${goal.finishBy}`, unplanned && `${unplanned} not planned`].filter(Boolean).join(", ") };
}
