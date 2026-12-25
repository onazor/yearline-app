"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef } from "react";
import { quarterShare, yearOf } from "@/lib/progress";
import { Search } from "./Search";

export type GoalLink = { id: number; year: number; title: string };

export function Header({ goals, now }: { goals: GoalLink[]; now: string }) {
  const pathname = usePathname();
  const [, first, second] = pathname.split("/");
  const picker = useRef<HTMLDivElement>(null);
  const thisYear = yearOf(now);

  // the year of the page, or of the goal, or else this year or the next year that has goals
  const goalYears = goals.map((g) => g.year);
  const nextYear = Math.min(...goalYears.filter((y) => y >= thisYear));
  const homeYear = Number.isFinite(nextYear) ? nextYear : thisYear;
  const year = /^\d{4}$/.test(first) ? Number(first) : (first === "goals" && goals.find((g) => g.id === Number(second))?.year) || homeYear;

  const firstYear = Math.min(...goalYears, thisYear, year);
  const lastYear = Math.max(...goalYears, thisYear, year) + 3;
  const years = Array.from({ length: lastYear - firstYear + 1 }, (_, i) => firstYear + i);
  const close = () => picker.current?.hidePopover();
  const pageLink = (href: string, text: string) => <Link href={href} aria-current={pathname === href ? "page" : undefined} className={`tab px-2 sm:px-3 ${pathname === href ? "tab-current" : ""}`}>{text}</Link>;

  return (
    <header className="sticky top-0 z-10 border-b border-line bg-paper">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center px-2 sm:px-3 lg:flex-nowrap">
        {pageLink("/", "Today")}
        {pageLink(`/${year}`, String(year))}
        <YearLine year={year} now={now} currentQuarter={first === String(year) ? second?.toLowerCase() : ""} />
        <button popoverTarget="year-picker" className="text-button ml-auto lg:ml-0">Years<span className="sr-only">, change year or quarter</span></button>
        <Search goals={goals} year={year} />
      </div>

      <div ref={picker} id="year-picker" popover="auto" className="fixed top-28 mx-auto max-h-[70vh] w-80 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-sm border border-control-border bg-surface p-3 text-ink lg:top-16">
        <ul>
          {years.map((y) => (
            <li key={y} className="flex items-center justify-between border-t border-line first:border-t-0">
              <Link href={`/${y}`} onClick={close} className={`tab ${y === year ? "font-bold underline" : ""}`}>{y}</Link>
              {[1, 2, 3, 4].map((q) => <Link key={q} href={`/${y}/q${q}`} onClick={close} aria-label={`Go to Q${q} ${y}`} className="tab">Q{q}</Link>)}
            </li>
          ))}
        </ul>
      </div>
    </header>
  );
}

// the quarter links form one line for the year, filled up to today
function YearLine({ year, now, currentQuarter }: { year: number; now: string; currentQuarter?: string }) {
  return (
    <nav aria-label="Quarters" className="order-last flex basis-full gap-0.5 px-2 pb-2 lg:order-none lg:mx-6 lg:flex-1 lg:basis-auto lg:px-0 lg:py-1.5">
      {[1, 2, 3, 4].map((q) => {
        const share = quarterShare(year, q, now);
        const current = currentQuarter === `q${q}`;
        return (
          <Link key={q} href={`/${year}/q${q}`} aria-label={`Q${q} ${year}`} aria-current={current ? "page" : undefined} className={`flex min-h-11 flex-1 flex-col justify-end gap-1 hover:no-underline ${current ? "font-bold" : "text-muted hover:text-ink"}`}>
            <span className={`w-fit rounded-[3px] text-sm leading-none ${current ? "-my-0.5 bg-inverse px-1.5 py-0.5 text-on-inverse" : ""}`}>Q{q}</span>
            <span className="relative mb-1 h-2 bg-soft">
              <span className="absolute inset-y-0 left-0 bg-muted" style={{ width: `${share * 100}%` }} />
              {share > 0 && share < 1 && <span className="absolute -inset-y-1 w-2 -translate-x-1/2 rounded-[2px] border border-on-now bg-now" style={{ left: `${share * 100}%` }} />}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
