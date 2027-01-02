import Link from "next/link";
import { budgetRows, budgetTotal, roundPeso } from "@/lib/budget";
import { db } from "@/lib/db";
import { limits } from "@/lib/expense-schema";
import { findCategories, spentByCategory } from "@/lib/expenses";
import { expensesDb } from "@/lib/expenses-db";
import { allHabits, firstFoodWeek, foodWeeks, isShortWeek, resultWords, weekStart } from "@/lib/food";
import { formatDate, peso } from "@/lib/format";
import { foodEntries, foodHabits, foodTargets } from "@/lib/schema";
import { LimitBar } from "./SpendingSummary";

// the expenses of this month and the food of this week on Home, each with a button that opens its empty row
export async function TodaySummary({ now }: { now: string }) {
  const month = now.slice(0, 7);
  const start = weekStart(now);
  // the goals on Home must keep working when the database for expenses does not
  const loadExpenses = Promise.all([findCategories(), expensesDb.select().from(limits), spentByCategory(month)]).catch(() => null);
  const [money, entries, targets, habitRows] = await Promise.all([loadExpenses, db.select().from(foodEntries), db.select().from(foodTargets), db.select().from(foodHabits)]);
  const { spent, limit } = money ? budgetTotal(budgetRows(...money, month)) : { spent: 0, limit: null };
  const left = limit === null ? 0 : roundPeso(limit - spent);
  const habits = allHabits(habitRows);
  const week = foodWeeks(entries, targets, firstFoodWeek(entries, targets, start), start, habits).weeks.at(-1)!;
  const focus = habits.filter((h) => h.focus && (isShortWeek(start) || week.results[h.key].target !== null));
  const today = entries.filter((e) => e.date === now).length;

  return (
    <div className="grid gap-x-8 gap-y-6 border-b border-line py-5 lg:grid-cols-2">
      <section aria-label="Expenses this month">
        <div className="flex items-center justify-between gap-3"><h2><Link href="/expenses" className="title-link font-semibold">Expenses in {formatDate(now, { month: "long" })}</Link></h2><Link href="/expenses?new=1" className="button flex shrink-0 items-center">Add expense</Link></div>
        {money ? <p className="mt-1 text-sm"><span className="text-2xl font-bold tracking-tight tabular-nums">{peso(spent)}</span> <span className="text-muted">spent{limit === null && ", no limits set"}</span></p> : <p className="mt-1 text-sm text-muted">Could not load the expenses. Reload the page to try again.</p>}
        {limit !== null && <><LimitBar spent={spent} limit={limit} className="mt-2 h-1.5" /><p className="mt-1.5 text-sm"><Link href="/expenses/budget" className="title-link font-normal"><span className={`font-semibold tabular-nums ${left < 0 ? "text-signal-error" : ""}`}>{peso(Math.abs(left))}</span> {left < 0 ? "over the limit of" : "left of"} {peso(limit)}</Link></p></>}
      </section>
      <section aria-label="Food this week" className="lg:border-l lg:border-line lg:pl-8">
        <div className="flex items-center justify-between gap-3"><h2><Link href="/food" className="title-link font-semibold">Food this week</Link></h2><Link href="/food?new=1" className="button flex shrink-0 items-center">Log food</Link></div>
        <p className="mt-1 text-sm text-muted">{today ? `${today} ${today === 1 ? "entry" : "entries"} today` : "Nothing logged today"}</p>
        {focus.length > 0 && (
          <ul className="mt-2 grid grid-cols-[repeat(auto-fit,minmax(5.75rem,1fr))] gap-x-4 gap-y-2 text-sm">
            {focus.map((habit) => {
              const { total, target } = week.results[habit.key];
              return <li key={habit.key}><Link href="/food/progress" className="group block"><span className="block truncate text-muted">{habit.name}</span> <span className="block"><span className="font-semibold tabular-nums">{total}{target !== null && ` of ${target}`}</span> {target === null && total === 1 ? habit.unit.slice(0, -1) : habit.unit}</span> <span className="block text-xs text-muted group-hover:underline">{resultWords(habit, week.results[habit.key], week.loggedDays, false)}</span></Link></li>;
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
