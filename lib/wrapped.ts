import { roundPeso } from "./budget.ts";
import { itemGroups } from "./food.ts";
import type { Goal } from "./goals.ts";
import { addDays, finishedDate, monthOf, yearOf } from "./progress.ts";

// all facts of the yearly story live here as plain functions, with no database or screen code. A part without data is null or empty, and the story leaves it out

// the story of a year comes out in its last week, from December 25, and stays after that
export const wrappedIsOut = (year: number, now: string) => now >= `${year}-12-25`;

export type SpentRow = { date: string; name: string; amount: number; category: string };
type FoodRow = { date: string; rice: number; items: string[] };
// lib/goals.ts opens the database, so the page asks it these two questions first
export type GoalRow = Goal & { isDone: boolean; hasPlaces: boolean };
type JobRow = { title: string; startDate: string; endDate: string | null };

const sum = (numbers: number[]) => roundPeso(numbers.reduce((a, b) => a + b, 0));
const daysBetween = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / 86_400_000 + 1;
const inYear = (date: string | null, year: number, last: string): date is string => !!date && yearOf(date) === year && date <= last;

export function moneyFacts(rows: SpentRow[], year: number, last: string, spentLastYear: number) {
  if (!rows.length) return null;
  const months = Array.from({ length: monthOf(last) }, (_, i) => sum(rows.filter((r) => monthOf(r.date) === i + 1).map((r) => r.amount)));
  const groups = (key: (row: SpentRow) => string) => [...Map.groupBy(rows, key).values()].map((group) => ({ rows: group, count: group.length, total: sum(group.map((r) => r.amount)) }));
  const [day] = groups((r) => r.date).sort((a, b) => b.total - a.total);
  const [largest] = day.rows.toSorted((a, b) => b.amount - a.amount);
  return {
    total: sum(rows.map((r) => r.amount)),
    count: rows.length,
    months,
    topMonth: months.indexOf(Math.max(...months)),
    // empty when there is nothing to compare with
    lessThanLastYear: spentLastYear ? roundPeso(spentLastYear - sum(rows.map((r) => r.amount))) : null,
    categories: groups((r) => r.category).sort((a, b) => b.total - a.total).slice(0, 5).map((g) => ({ name: g.rows[0].category, total: g.total, count: g.count })),
    // the names that come back most often, such as a ride or a restaurant
    regulars: groups((r) => r.name.trim().toLowerCase()).filter((g) => g.count > 1).sort((a, b) => b.count - a.count || b.total - a.total).slice(0, 5).map((g) => ({ name: g.rows[0].name.trim(), total: g.total, count: g.count })),
    biggestDay: { date: day.rows[0].date, total: day.total, count: day.count, top: largest.name, category: largest.category },
    daysWithout: daysBetween(`${year}-01-01`, last) - new Set(rows.map((r) => r.date)).size,
  };
}

export function foodFacts(entries: FoodRow[]) {
  if (!entries.length) return null;
  const count = (item: string) => entries.filter((e) => e.items.includes(item)).length;
  const days = (item: string) => new Set(entries.filter((e) => e.items.includes(item)).map((e) => e.date)).size;
  const top = (items: string[]) => items.map((name) => ({ name, count: count(name) })).filter((i) => i.count).sort((a, b) => b.count - a.count).slice(0, 5);
  return {
    count: entries.length,
    days: new Set(entries.map((e) => e.date)).size,
    rice: entries.reduce((total, e) => total + e.rice, 0),
    proteins: top(itemGroups.Protein),
    drinks: top(itemGroups.Drink),
    habits: ["Vegetables", "Fruit", "Sugary drink", "Fried or fast food"].map((name) => ({ name, days: days(name) })).filter((h) => h.days),
  };
}

export function goalFacts(goals: GoalRow[], year: number, last: string) {
  const kept = goals.filter((g) => g.status !== "dropped");
  const steps = kept.filter((g) => g.type === "steps").flatMap((g) => g.steps.filter((s) => !s.droppedDate && inYear(s.doneDate, year, last)));
  const done = kept.filter((g) => g.isDone).map((g) => ({ title: g.title, date: (g.type === "steps" ? finishedDate(g.steps) : null) ?? "" })).sort((a, b) => a.date.localeCompare(b.date));
  const totals = kept.filter((g) => g.type === "repeating").map((g) => ({ goal: g, logs: g.logs.filter((l) => inYear(l.date, year, last)) })).map(({ goal, logs }) => ({ title: goal.title, unit: goal.unit!, total: sum(logs.map((l) => l.amount)), logs }));
  const saving = totals.find((t) => t.unit === "PHP" && t.total > 0);
  const months = Array.from({ length: monthOf(last) }, (_, i) => sum(saving?.logs.filter((l) => monthOf(l.date) <= i + 1).map((l) => l.amount) ?? []));
  return {
    count: kept.length,
    steps: steps.length,
    done,
    // what was logged, without money, the largest number first
    totals: totals.filter((t) => t.unit !== "PHP" && t.total > 0).map(({ title, unit, total }) => ({ title, unit, total })).sort((a, b) => b.total - a.total).slice(0, 5),
    saved: saving ? { total: saving.total, months } : null,
    places: kept.filter((g) => g.hasPlaces).flatMap((g) => g.steps).filter((s) => inYear(s.doneDate, year, last)).sort((a, b) => a.doneDate!.localeCompare(b.doneDate!)).map((s) => s.title),
  };
}

// spent is empty when the database for expenses does not answer
export function wrappedFacts({ year, now, goals, spent, spentLastYear, food, jobs }: { year: number; now: string; goals: GoalRow[]; spent: SpentRow[]; spentLastYear: number; food: FoodRow[]; jobs: JobRow[] }) {
  const last = now < `${year}-12-31` ? now : `${year}-12-31`;
  const rows = spent.filter((r) => inYear(r.date, year, last));
  const entries = food.filter((e) => inYear(e.date, year, last));
  const logDates = goals.flatMap((g) => g.logs.map((l) => l.date));
  const stepDates = goals.filter((g) => g.type === "steps").flatMap((g) => g.steps.map((s) => s.doneDate));
  const dates = [...rows.map((r) => r.date), ...entries.map((e) => e.date), ...logDates, ...stepDates].filter((date) => inYear(date, year, last));
  const written = new Set(dates);
  const length = daysBetween(`${year}-01-01`, last);
  return {
    year,
    isOver: now >= `${year}-12-01`,
    records: dates.length,
    // one true or false for each day up to today
    days: Array.from({ length }, (_, i) => written.has(addDays(`${year}-01-01`, i))),
    money: moneyFacts(rows, year, last, spentLastYear),
    goals: goalFacts(goals, year, last),
    food: foodFacts(entries),
    jobs: jobs.filter((j) => yearOf(j.startDate) <= year && (!j.endDate || yearOf(j.endDate) >= year) && j.startDate <= last),
  };
}
export type WrappedFacts = ReturnType<typeof wrappedFacts>;
