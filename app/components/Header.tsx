"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef } from "react";
import { Search } from "./Search";

export type GoalLink = { id: number; year: number; title: string };

export function Header({ goals, thisYear }: { goals: GoalLink[]; thisYear: number }) {
  const [, first, second] = usePathname().split("/");
  const picker = useRef<HTMLDivElement>(null);

  // the year of the page, or of the goal, or else this year or the next year that has goals
  const goalYears = goals.map((g) => g.year);
  const nextYear = Math.min(...goalYears.filter((y) => y >= thisYear));
  const homeYear = Number.isFinite(nextYear) ? nextYear : thisYear;
  const year = /^\d{4}$/.test(first) ? Number(first) : (first === "goals" && goals.find((g) => g.id === Number(second))?.year) || homeYear;

  const firstYear = Math.min(...goalYears, thisYear, year);
  const lastYear = Math.max(...goalYears, thisYear, year) + 3;
  const years = Array.from({ length: lastYear - firstYear + 1 }, (_, i) => firstYear + i);
  const close = () => picker.current?.hidePopover();

  return (
    <header className="sticky top-0 z-10 border-b border-line bg-surface">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 px-4 sm:px-6">
        <Link href="/" className="flex min-h-11 items-center font-bold">Yearline</Link>
        <nav aria-label="Years and quarters" className="order-last flex basis-full items-center sm:order-none sm:basis-auto">
          <button popoverTarget="year-picker" aria-label={`Choose a year and quarter, now ${year}`} className="button my-1 mr-2">{year}, change</button>
          {[1, 2, 3, 4].map((q) => {
            const current = first === String(year) && second?.toLowerCase() === `q${q}`;
            return <Link key={q} href={`/${year}/q${q}`} aria-label={`Q${q} ${year}`} aria-current={current ? "page" : undefined} className={`tab ${current ? "tab-current" : "text-muted"}`}>Q{q}</Link>;
          })}
        </nav>
        <div className="ml-auto"><Search goals={goals} year={year} /></div>
      </div>

      <div ref={picker} id="year-picker" popover="auto" className="fixed top-28 mx-auto max-h-[70vh] w-80 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-sm border border-control-border bg-surface p-3 text-ink sm:top-16">
        <ul>
          {years.map((y) => (
            <li key={y} className="flex items-center justify-between border-t border-line first:border-t-0">
              <Link href={`/${y}`} onClick={close} className={`tab font-mono ${y === year ? "font-semibold underline" : ""}`}>{y}</Link>
              {[1, 2, 3, 4].map((q) => <Link key={q} href={`/${y}/q${q}`} onClick={close} aria-label={`Go to Q${q} ${y}`} className="tab">Q{q}</Link>)}
            </li>
          ))}
        </ul>
      </div>
    </header>
  );
}
