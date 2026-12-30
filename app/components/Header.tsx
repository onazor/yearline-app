"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { quarterMonths, quarterOf, yearOf } from "@/lib/progress";
import { Icon } from "./Icon";
import { Search } from "./Search";

export type GoalLink = { id: number; year: number; title: string };

const calendar = "M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM3 10h18M8 3v4M16 3v4";
const checkedCalendar = `${calendar}M9 15.5l2 2 4-4`;
const table = "M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM3 9.5h18M3 15h18M9.5 9.5V20";
const coin = "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM10 17V7.5h2.5a2.75 2.75 0 0 1 0 5.5H10M7.5 10.25h9";
const cutlery = "M5 3v5a2.5 2.5 0 0 0 5 0V3M7.5 3v18M18.5 21V3c-3 1-4 4-4 7v3h4";
const chart = "M4 4v16h16M8.5 16v-4M13 16V8M17.5 16v-6";
const list = "M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01";
const upAndDown = "M8 9l4-4 4 4M8 15l4 4 4-4";
const sliders = "M4 8h9M19 8h1M4 16h1M11 16h9M16 5.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM8 13.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z";
const panel = "M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM9 4v16";

// a sidebar on a laptop, and a bar at the top on a phone
export function Header({ goals, now, startsOpen }: { goals: GoalLink[]; now: string; startsOpen: boolean }) {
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

  // the choice is kept in a cookie for a year, so the page opens the same way next time
  const [open, setOpen] = useState(startsOpen);
  function toggle() {
    document.cookie = `sidebar=${open ? "closed" : "open"}; path=/; max-age=31536000; samesite=lax`;
    setOpen(!open);
  }
  useEffect(() => {
    function toggleOnShortcut(event: KeyboardEvent) {
      if (!(event.ctrlKey || event.metaKey) || event.key !== "\\") return;
      event.preventDefault();
      toggle();
    }
    window.addEventListener("keydown", toggleOnShortcut);
    return () => window.removeEventListener("keydown", toggleOnShortcut);
  });

  function item(href: string, content: React.ReactNode) {
    const current = pathname.toLowerCase() === href;
    return <Link key={href} href={href} aria-current={current ? "page" : undefined} className={`nav-item ${current ? "nav-current" : ""}`}>{content}</Link>;
  }
  // a phone shows the items of one area at a time, and a laptop shows all of them under their names
  const inExpenses = first === "expenses";
  const inFood = first === "food";
  const area = (name: string, href: string, current: boolean) => <Link href={href} aria-current={current ? "true" : undefined} className={`nav-item font-medium lg:hidden ${current ? "nav-current" : "text-muted"}`}>{name}</Link>;
  const areaName = (name: string) => <p className="mt-5 mb-0.5 hidden px-2 text-sm font-semibold lg:block">{name}</p>;
  const icon = (path: string) => <Icon path={path} className="hidden size-4.5 lg:block" />;

  return (
    <header className="contents">
      {/* one button that stays in the corner of the sidebar, or of the page when the sidebar is closed */}
      <button onClick={toggle} aria-label="Sidebar" aria-expanded={open} title={`${open ? "Close" : "Open"} the sidebar (Cmd or Ctrl + \\)`} className={`fixed top-2.5 z-20 hidden size-8 cursor-pointer items-center justify-center rounded-md transition-[left] duration-200 hover:bg-hover motion-reduce:transition-none lg:flex ${open ? "left-50" : "left-2.5"}`}><Icon path={panel} /></button>

      <div data-open={open} className={`sticky top-0 z-10 border-b border-line bg-sidebar transition-[translate,visibility] duration-200 motion-reduce:transition-none lg:fixed lg:inset-y-0 lg:left-0 lg:w-60 lg:overflow-y-auto lg:border-r lg:border-b-0 ${open ? "" : "lg:invisible lg:-translate-x-full"}`}>
        <div className="flex flex-wrap items-center px-2 py-1 lg:h-full lg:flex-col lg:flex-nowrap lg:items-stretch lg:gap-0.5 lg:p-2.5">
          <p className="mb-3 hidden h-8 items-center gap-2 px-1.5 text-sm font-semibold lg:flex"><span aria-hidden className="flex size-6 items-center justify-center rounded-sm bg-ink text-xs font-bold text-paper">Y</span>Yearline</p>
          {area("Goals", "/", !inExpenses && !inFood)}
          {area("Expenses", "/expenses", inExpenses)}
          {area("Food", "/food", inFood)}
          <div className="max-lg:ml-auto"><Search goals={goals} year={year} /></div>
          <div className={`flex basis-full items-center lg:basis-auto lg:flex-col lg:items-stretch lg:gap-0.5 ${inExpenses || inFood ? "max-lg:hidden" : ""}`}>
            {areaName("Goals")}
            {item("/", <>{icon(checkedCalendar)}Today</>)}
            {item(`/${year}`, <>{icon(calendar)}{year}</>)}
            <nav aria-label="Quarters" className="flex flex-1 lg:ml-4 lg:flex-none lg:flex-col lg:gap-0.5 lg:border-l lg:border-control-border lg:pl-2.5">
              {[1, 2, 3, 4].map((q) => (
                <div key={q} className="flex-1 max-lg:*:justify-center">
                  {item(`/${year}/q${q}`, <>Q{q}<span className="sr-only"> {year}</span><span aria-hidden className="ml-auto hidden text-xs font-normal text-muted lg:inline">{year === thisYear && q === quarterOf(now) ? "Now" : quarterMonths[q - 1]}</span></>)}
                </div>
              ))}
            </nav>
            <button popoverTarget="year-picker" className="nav-item max-lg:min-w-11 max-lg:justify-center"><Icon path={upAndDown} /><span className="max-lg:sr-only">Other years</span><span className="sr-only">, change year or quarter</span></button>
          </div>
          <div className={`flex basis-full lg:basis-auto lg:flex-col lg:gap-0.5 ${inExpenses ? "" : "max-lg:hidden"}`}>
            {areaName("Expenses")}
            {item("/expenses", <>{icon(table)}All expenses</>)}
            {item("/expenses/budget", <>{icon(coin)}Budget</>)}
          </div>
          <div className={`flex basis-full lg:basis-auto lg:flex-col lg:gap-0.5 ${inFood ? "" : "max-lg:hidden"}`}>
            {areaName("Food")}
            {item("/food", <>{icon(cutlery)}Food log</>)}
            {item("/food/progress", <>{icon(chart)}Progress</>)}
            {item("/food/plan", <>{icon(list)}Meal plan</>)}
          </div>
          <div className="hidden lg:mt-auto lg:block lg:pt-4">{item("/settings", <>{icon(sliders)}Settings and export</>)}</div>
        </div>

        <div ref={picker} id="year-picker" popover="auto" className="fixed top-26 mx-auto max-h-[70vh] w-72 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-md border border-line bg-paper p-1.5 text-ink shadow-lg lg:top-40 lg:left-62 lg:mx-0">
          <ul>
            {years.map((y) => (
              <li key={y} className="flex items-center text-center">
                <Link href={`/${y}`} onClick={close} className={`nav-item ${y === year ? "font-semibold text-ink" : ""}`}>{y}</Link>
                {[1, 2, 3, 4].map((q) => <Link key={q} href={`/${y}/q${q}`} onClick={close} aria-label={`Go to Q${q} ${y}`} className="nav-item flex-1 justify-center">Q{q}</Link>)}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </header>
  );
}
