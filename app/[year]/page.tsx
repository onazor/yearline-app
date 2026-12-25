import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Filters } from "@/app/components/Filters";
import { ProgressBar } from "@/app/components/ProgressBar";
import { CategoryTag, StatusTag } from "@/app/components/Tag";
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
      <div className="flex items-center justify-between gap-4">
        <h1>{year}</h1>
        <Link href={`/goals/new?year=${year}`} className="button button-primary flex items-center">New goal</Link>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        {allGoals.length > 0 && <Filters category={String(category)} status={String(status)} />}
        {allGoals.length > 0 && lastYearGoals > 0 && <Link href={`/${year}/start`} className="link">Bring goals forward from {Number(year) - 1}</Link>}
      </div>
      {!allGoals.length && <p className="mt-6">No goals for {year} yet. {lastYearGoals > 0 && <Link href={`/${year}/start`} className="underline">Bring some forward from {Number(year) - 1}?</Link>}</p>}
      {allGoals.length > 0 && !shown.length && <p className="mt-6">No goals match these filters. <Link href={`/${year}`} className="underline">Show all goals</Link></p>}

      {/* the column names stay visible while scrolling, a phone has quarter labels in each goal instead */}
      {shown.length > 0 && (
        <div aria-hidden className="year-row sticky top-0 z-1 mt-3 border-y border-line bg-paper text-sm text-muted max-lg:hidden">
          {["Goal", "Status", "Full year", "Q1", "Q2", "Q3", "Q4"].map((name, i) => <span key={name} className={i ? "cell" : "py-1.5"}>{name}</span>)}
        </div>
      )}

      {categories.filter((c) => shown.some((g) => g.category === c)).map((c) => {
        const inCategory = shown.filter((g) => g.category === c);
        return (
          <section key={c} aria-label={c} className="mt-8 lg:mt-2">
            <h2 className="row pb-1 text-sm font-normal text-muted"><CategoryTag name={c} /> {inCategory.length}</h2>
            <ul>{inCategory.map((g) => <GoalRow key={g.id} goal={g} now={now} />)}</ul>
          </section>
        );
      })}
    </>
  );
}

function GoalRow({ goal, now }: { goal: Goal; now: string }) {
  const { cells, full, share, detail } = goal.type === "steps" ? stepsCells(goal) : repeatingCells(goal, now);
  return (
    <li className="year-row row gap-x-3 py-3 text-sm max-lg:flex max-lg:flex-wrap max-lg:items-center lg:gap-x-0 lg:py-0 lg:hover:bg-sidebar">
      <div className="max-lg:mb-1 max-lg:basis-full lg:py-1.5 lg:pr-3"><Link href={`/goals/${goal.id}`} className="title-link leading-snug max-lg:text-base">{goal.title}</Link></div>
      <div className="cell"><StatusTag status={statusText(goal, now)} /></div>
      <div className="cell max-lg:flex-1 lg:py-1">
        <p>{full}</p>
        <ProgressBar share={share} className="my-0.5" />
        {detail && <p className="text-xs text-muted">{detail}</p>}
      </div>
      <div className="max-lg:mt-2 max-lg:grid max-lg:basis-full max-lg:grid-cols-4 lg:contents">
        {cells.map((cell, i) => (
          <Link key={i} href={`/goals/${goal.id}?q=${i + 1}`} prefetch={false} className={`cell min-h-11 pr-1 hover:bg-hover ${cell.muted ? "text-muted" : ""}`}>
            <span className="block text-xs text-muted lg:sr-only">Q{i + 1} </span>
            <span className="text-xs">{cell.text}</span>
          </Link>
        ))}
      </div>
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
  return { cells, full: resultText(year, goal.unit!), share: year.target ? year.total / year.target : 0, detail: `${year.periodsMet} of ${year.periods} ${goal.period}s met` };
}

function stepsCells(goal: Goal) {
  const top = topSteps(goal.steps);
  const progress = stepsProgress(goal.steps);
  const cells = [1, 2, 3, 4].map((q) => {
    const inQuarter = top.filter((s) => stepQuarter(s, goal.steps, goal.year) === q);
    return inQuarter.length ? { text: `${inQuarter.filter((s) => stepShare(s, goal.steps) === 1).length} of ${amountText(inQuarter.length, "steps")}`, muted: false } : { text: "No steps", muted: true };
  });
  const unplanned = top.filter((s) => !stepQuarter(s, goal.steps, goal.year)).length;
  return { cells, full: `${progress.done} of ${progress.total} steps`, share: progress.share, detail: unplanned ? `${unplanned} not planned` : "" };
}
