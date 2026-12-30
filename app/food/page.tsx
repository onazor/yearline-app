import { and, desc, like, min, or, sql } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { FoodTable } from "@/app/components/FoodTable";
import { MonthSelect } from "@/app/components/MonthSelect";
import { NewFoodButton } from "@/app/components/NewFoodButton";
import { requireLogin } from "@/lib/auth";
import { isMonth } from "@/lib/budget";
import { db } from "@/lib/db";
import { firstFoodMonday, foodWeeks, habits, meals, resultWords } from "@/lib/food";
import { formatDate, formatNumber } from "@/lib/format";
import { addDays, periodStart, today, yearOf } from "@/lib/progress";
import { foodEntries, foodPlan, foodTargets } from "@/lib/schema";

export const metadata: Metadata = { title: "Food log" };

export default async function FoodPage({ searchParams }: PageProps<"/food">) {
  await requireLogin();
  const query = await searchParams;
  const now = today();
  const search = String(query.q ?? "").trim();
  const asked = String(query.month ?? "");
  const month = isMonth(asked) ? asked : now.slice(0, 7);

  // the search looks at the names and at what is in the food, in all years
  const words = search.split(/\s+/).map((word) => `%${word.replace(/[\\%_]/g, "\\$&")}%`);
  const where = search ? and(...words.map((word) => or(sql`${foodEntries.dish} like ${word} escape '\\'`, sql`${foodEntries.items} like ${word} escape '\\'`))) : like(foodEntries.date, `${month}-%`);
  const [found, all, targets, plan, [{ first }]] = await Promise.all([db.select().from(foodEntries).where(where), db.select().from(foodEntries).orderBy(desc(foodEntries.date), desc(foodEntries.id)), db.select().from(foodTargets), db.select().from(foodPlan), db.select({ first: min(foodEntries.date) }).from(foodEntries)]);
  const entries = found.sort((a, b) => b.date.localeCompare(a.date) || meals.indexOf(a.meal) - meals.indexOf(b.meal) || a.id - b.id);
  const most = query.all ? 100_000 : 300;

  // the last 400 different dishes, each as it was logged the last time
  const dishes = [...new Map(all.toReversed().map((e) => [e.dish.toLowerCase(), { dish: e.dish, rice: e.rice, items: e.items }]))].map(([, dish]) => dish).toReversed().slice(0, 400);

  const monday = periodStart(now, "week");
  const week = foodWeeks(all, targets, firstFoodMonday(all, targets, monday), monday).weeks.at(-1)!;
  const focus = habits.filter((h) => h.focus && week.results[h.key].target !== null);

  const thisYear = yearOf(now);
  const years = Array.from({ length: Math.max(thisYear, yearOf(month)) - Math.min(yearOf(first ?? now), yearOf(month)) + 1 }, (_, i) => Math.max(thisYear, yearOf(month)) - i);
  // the hour in Manila, and the tests always start in the morning
  const hour = process.env.TODAY ? 8 : Number(new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Manila", hour: "numeric", hourCycle: "h23" }).format(new Date()));
  const newDate = now.startsWith(month) ? now : entries[0]?.date ?? `${month}-01`;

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
                <span className="block text-sm">{total} of {habit.rule === "at most" && "at most "}{target} days this week</span>
                {/* the seven days of this week */}
                <span aria-hidden className="mt-1.5 grid grid-cols-7 gap-1">{byDay.map((count, i) => <span key={i} className={`h-1.5 rounded-full ${count ? (habit.rule === "at least" ? "bg-accent" : "bg-(--limit)") : "bg-line"} ${addDays(monday, i) === now ? "outline-1 outline-offset-2 outline-control-border" : ""}`} />)}</span>
              </Link>
            );
          })}
        </section>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-line pt-3">
        {!search && <MonthSelect month={month} years={years} path="/food" label="Month of the food log" />}
        {!search && !now.startsWith(month) && <Link href="/food" className="link">This month</Link>}
        <form action="/food" role="search" className="flex max-sm:basis-full sm:ml-auto"><input key={search} type="search" name="q" defaultValue={search} placeholder="Search, such as pork" aria-label="Search all food" className="field sm:w-52" /></form>
        {search && <Link href="/food" className="link">Clear search</Link>}
      </div>

      {search && <p className="pt-3 text-sm text-muted">{formatNumber(entries.length)} {entries.length === 1 ? "entry" : "entries"} on {formatNumber(new Set(entries.map((e) => e.date)).size)} {new Set(entries.map((e) => e.date)).size === 1 ? "day" : "days"} in all years for “{search}”</p>}
      {!search && !entries.length && <p className="pt-4 text-sm text-muted">Nothing is logged in {formatDate(`${month}-01`, { month: "long", year: "numeric" })} yet. Add the first dish below.</p>}
      <FoodTable key={`${month} ${search}`} entries={entries.slice(0, most)} dishes={dishes} planned={Object.fromEntries(plan.map((p) => [`${p.weekday} ${p.meal}`, p.dish]))} newDate={newDate} now={now} hour={hour} canAdd={!search}>
        {entries.length > most && <Link href={`/food?${new URLSearchParams({ ...(search ? { q: search } : { month }), all: "1" })}`} scroll={false} className="link px-2">Show all {formatNumber(entries.length)} entries</Link>}
      </FoodTable>
    </>
  );
}
