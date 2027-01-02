import { asc } from "drizzle-orm";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { FoodTable } from "@/app/components/FoodTable";
import { NewFoodButton } from "@/app/components/NewFoodButton";
import { TableFilters } from "@/app/components/TableFilters";
import { requireLogin } from "@/lib/auth";
import { db } from "@/lib/db";
import { filterQuery, onlyMonth, readFilters, startFilters } from "@/lib/filters";
import { firstFoodWeek, allHabits, allItems, foodWeeks, hiddenItems, isShortWeek, matchingFood, meals, ownItems, ownMeals, resultWords, searchFood, weekDays, weekStart } from "@/lib/food";
import { formatDate, formatNumber } from "@/lib/format";
import { addDays, today, yearOf } from "@/lib/progress";
import { foodEntries, foodHabits, foodTargets } from "@/lib/schema";

export const metadata: Metadata = { title: "Food log" };

export default async function FoodPage({ searchParams }: PageProps<"/food">) {
  await requireLogin();
  const query = await searchParams;
  const now = today();
  const search = String(query.q ?? "").trim();
  const newestFirst = query.sort === "newest";

  // the filters in the address, or else the last ones used on this device, or else this month
  const saved = (await cookies()).get("food-filters")?.value ?? "";
  const asked = new URLSearchParams([...[query.filter ?? []].flat().map((f) => ["filter", f]), ...(query.match === "any" ? [["match", "any"]] : [])]);
  const filters = readFilters(asked, "food") ?? readFilters(new URLSearchParams(saved), "food") ?? startFilters;
  const month = search ? null : onlyMonth(filters, now);

  const [all, targets, habitRows] = await Promise.all([db.select().from(foodEntries).orderBy(asc(foodEntries.date), asc(foodEntries.id)), db.select().from(foodTargets), db.select().from(foodHabits)]);
  const addedMeals = ownMeals(all);
  const mealOrder = [...meals, ...addedMeals];
  const found = search ? searchFood(all, search) : matchingFood(all, filters, now);
  // the meals of a day stay in their order, also with the newest day first
  const entries = found.toSorted((a, b) => (newestFirst ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date)) || mealOrder.indexOf(a.meal) - mealOrder.indexOf(b.meal) || a.id - b.id);
  // a long table shows its first rows, and the rest after a click
  const shown = entries.slice(0, query.all ? 100_000 : 300);
  const days = new Set(entries.map((e) => e.date)).size;
  const shownDates = new Set(shown.map((e) => e.date));

  function link(changes: Record<string, string>) {
    const values = { sort: newestFirst ? "newest" : "", q: search, ...changes };
    return `/food?${new URLSearchParams([...Object.entries(values).filter(([, value]) => value), ...filterQuery(filters)])}`;
  }

  // the last 400 different dishes, each as it was logged the last time
  const dishes = [...new Map(all.map((e) => [e.dish.toLowerCase(), { dish: e.dish, rice: e.rice, items: e.items }]))].map(([, dish]) => dish).toReversed().slice(0, 400);

  const own = ownItems(all);

  const start = weekStart(now);
  const habits = allHabits(habitRows);
  const week = foodWeeks(all, targets, firstFoodWeek(all, targets, start), start, habits).weeks.at(-1)!;
  // a short week around New Year shows the habits without a target
  const isShort = isShortWeek(start);
  const shownHabits = habits.filter((h) => isShort || week.results[h.key].target !== null);
  const focus = shownHabits.filter((h) => h.focus);
  // the habits that count each word, to say so when the word is removed
  const counted = Object.fromEntries(allItems.map((item) => {
    const entry = { date: now, meal: "Lunch", rice: 0, items: [item] };
    return [item, shownHabits.filter((h) => h.count([entry], [[entry]])).map((h) => h.name)];
  }));

  const thisYear = yearOf(now);
  const years = Array.from({ length: thisYear + 2 - yearOf(all[0]?.date ?? now) }, (_, i) => thisYear + 1 - i);
  // the hour in Manila, and the tests always start in the morning
  const hour = process.env.TODAY ? 8 : Number(new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Manila", hour: "numeric", hourCycle: "h23" }).format(new Date()));
  // a new entry starts with today, or with a day of the month in the table
  const newDate = query.new || !month || now.startsWith(month) ? now : (newestFirst ? entries[0] : entries.at(-1))?.date ?? `${month}-01`;

  const order = <Link href={link({ sort: newestFirst ? "" : "newest" })} scroll={false} aria-label={`Date, ${newestFirst ? "newest" : "oldest"} first`} className="filter filter-on"><svg aria-hidden viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" className="size-3"><path d={newestFirst ? "M6 2v8M3 7l3 3 3-3" : "M6 10V2M3 5l3-3 3 3"} /></svg>Date</Link>;

  return (
    <>
      <div className="flex items-center justify-between gap-4"><h1>Food</h1>{!search && <NewFoodButton />}</div>

      {focus.length > 0 && (
        <section aria-label="This week" className="mt-4 grid gap-x-8 gap-y-3 sm:grid-cols-3">
          {focus.map((habit) => {
            const { byDay, total, target } = week.results[habit.key];
            return (
              <Link key={habit.key} href="/food/progress" className="group block">
                <span className="flex items-baseline justify-between gap-2 text-sm"><span className="font-semibold underline decoration-transparent underline-offset-4 group-hover:decoration-control-border">{habit.name}</span>{" "}<span className="text-muted">{resultWords(habit, week.results[habit.key], week.loggedDays, false)}</span></span>{" "}
                <span className="block text-sm">{target === null ? total : `${total} of ${habit.rule === "at most" ? "at most " : ""}${target}`} {target === null && total === 1 ? habit.unit.slice(0, -1) : habit.unit} this week</span>
                {/* the days of this week */}
                <span aria-hidden className="mt-1.5 grid grid-cols-7 gap-1">{byDay.map((count, i) => <span key={i} className={`h-1.5 rounded-full ${count ? (habit.rule === "at least" ? "bg-accent" : "bg-(--limit)") : "bg-line"} ${weekDays(start)[i] === now ? "outline-1 outline-offset-2 outline-control-border" : ""}`} />)}</span>
              </Link>
            );
          })}
        </section>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-line pt-3">
        {search ? order : <TableFilters table="food" current={filters} years={years} ownItems={own} ownMeals={addedMeals}>{order}</TableFilters>}
        <form action="/food" role="search" className="flex max-sm:basis-full sm:ml-auto">
          {newestFirst && <input type="hidden" name="sort" value="newest" />}
          {filterQuery(filters).map(([name, value], i) => <input key={i} type="hidden" name={name} value={value} />)}
          <input key={search} type="search" name="q" defaultValue={search} placeholder="Search all years" aria-label="Search all food" className="field sm:w-44" />
        </form>
        {search && <Link href={link({ q: "" })} className="link">Clear search</Link>}
      </div>

      <p className="pt-3 text-sm text-muted">
        {entries.length > 0 ? `${formatNumber(entries.length)} ${entries.length === 1 ? "entry" : "entries"} on ${formatNumber(days)} ${days === 1 ? "day" : "days"}${search ? ` in all years for “${search}”` : month ? ` in ${formatDate(`${month}-01`, { month: "long", year: "numeric" })}` : ""}`
          : search ? "No food has this name." : month ? `Nothing is logged in ${formatDate(`${month}-01`, { month: "long", year: "numeric" })} yet. Add the first dish below.` : "No entries match these filters."}
      </p>
      <FoodTable key={`${search} ${filterQuery(filters)}`} entries={shown} logged={all.filter((e) => shownDates.has(e.date) || e.date >= addDays(now, -31))} dishes={dishes} lists={{ own, ownMeals: addedMeals, hidden: hiddenItems(habitRows), counted }} newestFirst={newestFirst} newDate={newDate} now={now} hour={hour} canAdd={!search} startNew={!!query.new}>
        {entries.length > shown.length && <Link href={link({ all: "1" })} scroll={false} className="link px-2">Show all {formatNumber(entries.length)} entries</Link>}
      </FoodTable>
    </>
  );
}
