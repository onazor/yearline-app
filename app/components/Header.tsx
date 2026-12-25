"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef } from "react";
import { yearOf } from "@/lib/progress";
import { Search } from "./Search";

export type GoalLink = { id: number; year: number; title: string };

// a sidebar on a laptop, and a bar at the top on a phone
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

  function item(href: string, text: string, label?: string) {
    const current = pathname.toLowerCase() === href;
    return <Link key={href} href={href} aria-label={label} aria-current={current ? "page" : undefined} className={`nav-item ${current ? "nav-current" : ""}`}>{text}</Link>;
  }

  return (
    <header className="sticky top-0 z-10 border-b border-line bg-sidebar lg:fixed lg:inset-y-0 lg:left-0 lg:w-56 lg:overflow-y-auto lg:border-r lg:border-b-0">
      <div className="flex flex-wrap items-center px-2 py-1 lg:h-full lg:flex-col lg:flex-nowrap lg:items-stretch lg:gap-0.5 lg:p-2">
        <p className="hidden px-2 py-2 text-sm font-semibold lg:block">Yearline</p>
        <div className="order-last lg:order-none"><Search goals={goals} year={year} /></div>
        {item("/", "Today")}
        <div className="lg:mt-4">{item(`/${year}`, String(year))}</div>
        <nav aria-label="Quarters" className="order-last flex basis-full lg:order-none lg:basis-auto lg:flex-col lg:gap-0.5 lg:pl-4">{[1, 2, 3, 4].map((q) => <div key={q} className="flex-1 max-lg:text-center max-lg:*:justify-center">{item(`/${year}/q${q}`, `Q${q}`, `Q${q} ${year}`)}</div>)}</nav>
        <button popoverTarget="year-picker" className="nav-item max-lg:ml-auto">Other years<span className="sr-only">, change year or quarter</span></button>
        <div className="hidden lg:mt-auto lg:block">{item("/settings", "Settings and export")}</div>
      </div>

      <div ref={picker} id="year-picker" popover="auto" className="fixed top-26 mx-auto max-h-[70vh] w-72 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-md border border-line bg-paper p-1.5 text-ink shadow-lg lg:top-20 lg:left-58 lg:mx-0">
        <ul>
          {years.map((y) => (
            <li key={y} className="flex items-center text-center">
              <Link href={`/${y}`} onClick={close} className={`nav-item ${y === year ? "font-semibold text-ink" : ""}`}>{y}</Link>
              {[1, 2, 3, 4].map((q) => <Link key={q} href={`/${y}/q${q}`} onClick={close} aria-label={`Go to Q${q} ${y}`} className="nav-item flex-1 justify-center">Q{q}</Link>)}
            </li>
          ))}
        </ul>
      </div>
    </header>
  );
}
