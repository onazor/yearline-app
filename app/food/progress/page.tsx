import type { Metadata } from "next";
import Link from "next/link";
import { AddHabit } from "@/app/components/AddHabit";
import { Arrow, WeekCell } from "@/app/components/FoodCells";
import { FoodMonth } from "@/app/components/FoodMonth";
import { FoodTargetForm } from "@/app/components/FoodTargetForm";
import { HabitMenu } from "@/app/components/HabitMenu";
import { Tick } from "@/app/components/FoodTags";
import { requireLogin } from "@/lib/auth";
import { isMonth } from "@/lib/budget";
import { db } from "@/lib/db";
import { firstFoodWeek, hiddenItems, allHabits, foodWeeks, isShortWeek, resultWords, targetStart, targetText, weekDays, weekMonth, weekStart, type Habit } from "@/lib/food";
import { formatDate } from "@/lib/format";
import { addDays, isDate, periodStart, today, yearOf } from "@/lib/progress";
import { foodEntries, foodHabits, foodTargets } from "@/lib/schema";

export const metadata: Metadata = { title: "Food progress" };

const shortDate = (date: string) => formatDate(date, { month: "short", day: "numeric" });

export default async function FoodProgressPage({ searchParams }: PageProps<"/food/progress">) {
  await requireLogin();
  const now = today();
  const thisWeek = weekStart(now);
  const query = await searchParams;
  const asked = String(query.week ?? "");
  const [entries, targets, habitRows] = await Promise.all([db.select().from(foodEntries), db.select().from(foodTargets), db.select().from(foodHabits)]);
  const hidden = hiddenItems(habitRows);
  const first = firstFoodWeek(entries, targets, thisWeek);
  const habits = allHabits(habitRows);
  const { weeks, next } = foodWeeks(entries, targets, first, thisWeek, habits);

  // targets have no meaning in a short week, so then the ones of the next full week show
  const from = targetStart(now);
  const targetsNow = (from > thisWeek ? foodWeeks(entries, targets, first, from, habits).weeks : weeks).at(-1)!.results;
  const fromText = from > thisWeek ? shortDate(from) : "this week";

  const link = (start: string) => (start === thisWeek ? "/food/progress" : `/food/progress?week=${start}`);
  const title = (current: "Week" | "Month", week: string, month: string) => (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <h1>Food progress</h1>
      {/* the other view opens at the same time of the year */}
      <nav aria-label="View" className="flex gap-1">{([["Week", week], ["Month", `/food/progress?month=${month}`]] as const).map(([name, href]) => <Link key={name} href={href} aria-current={name === current ? "true" : undefined} className={`filter ${name === current ? "filter-on" : ""}`}>{name}</Link>)}</nav>
    </div>
  );

  if (query.month !== undefined) {
    const latest = weekMonth(thisWeek);
    const month = isMonth(String(query.month)) ? String(query.month) : latest;
    const years = [...new Set([yearOf(month), ...Array.from({ length: yearOf(now) - yearOf(first) + 1 }, (_, i) => yearOf(now) - i)])].sort((a, b) => b - a);
    const lastWeek = weeks.findLast((w) => weekMonth(w.start) === month)?.start ?? thisWeek;
    return <>{title("Month", link(lastWeek), month)}<FoodMonth hidden={hidden} habits={habits} month={month} weeks={weeks} thisWeek={thisWeek} targetsNow={targetsNow} from={fromText} years={years} dates={new Set(entries.map((e) => e.date))} /></>;
  }

  const at = Math.max(0, isDate(asked) ? weeks.findIndex((w) => w.start === weekStart(asked)) : weeks.length - 1);
  const week = weeks[at];
  const isThisWeek = week.start === thisWeek;
  const ownDays = weekDays(week.start);
  // always from Monday to Sunday, and the days of the other year stay empty
  const days = Array.from({ length: 7 }, (_, i) => addDays(periodStart(week.start, "week"), i));
  const lastWeeks = weeks.slice(Math.max(0, at - 7), at + 1);
  const withTarget = habits.filter((h) => week.results[h.key].target !== null);
  const met = withTarget.filter((h) => week.results[h.key].met).length;
  const focus = habits.filter((h) => h.focus);

  function row(habit: Habit) {
    const result = week.results[habit.key];
    const words = resultWords(habit, result, week.loggedDays, !isThisWeek);
    return (
      <li key={habit.key} className="habit-row group row items-stretch py-2 text-sm lg:py-0">
        <div className="max-lg:col-span-7 lg:self-center lg:py-1.5 lg:pl-2"><div className="relative flex items-center justify-between gap-1 lg:-my-1 lg:min-h-7"><p className="min-w-0 font-medium wrap-anywhere max-lg:text-base">{habit.name}</p><HabitMenu habit={habit.key} name={habit.name} isFocus={!!habit.focus} isOwn={!!habit.isOwn} /></div>{isThisWeek && habit.tip && <p className="text-xs text-muted lg:pr-2">{habit.tip}</p>}</div>
        <div className="max-lg:col-span-4 lg:border-l lg:border-line">{isThisWeek ? <FoodTargetForm habit={habit.key} name={habit.name} rule={habit.rule} unit={habit.unit} amount={targetsNow[habit.key].target} from={fromText} /> : <p className="flex h-full items-center py-1.5 lg:px-2">{isShortWeek(week.start) ? "" : targetText(habit, result.target)}</p>}</div>
        <div className={`flex items-center text-sm max-lg:col-span-3 max-lg:justify-end lg:order-1 lg:border-l lg:border-line lg:px-2 ${result.met ? "font-semibold" : ""}`}>{result.target !== null ? <span className="flex items-center gap-1">{result.met && (!isThisWeek || habit.rule === "at least") && <Tick />}{words}</span> : <span className="text-muted">{result.total} {result.total === 1 ? habit.unit.slice(0, -1) : habit.unit}</span>}</div>
        {days.map((date) => (ownDays.includes(date) ? <Day key={date} count={result.byDay[ownDays.indexOf(date)]} habit={habit} date={date} now={now} /> : <span key={date} className="lg:border-l lg:border-line" />))}
      </li>
    );
  }

  return (
    <>
      {title("Week", link(week.start), weekMonth(week.start))}
      <div className="mt-3 flex flex-wrap items-center gap-x-1 gap-y-1">
        {at > 0 && <Link href={link(weeks[at - 1].start)} aria-label="Week before" className="text-button flex min-w-11 items-center justify-center desk:min-w-8"><Arrow d="M7.5 2.5L4 6l3.5 3.5" /></Link>}
        <p className="font-semibold">{shortDate(week.start)} to {formatDate(ownDays.at(-1)!, { month: "short", day: "numeric", year: "numeric" })}</p>
        {!isThisWeek && <Link href={link(weeks[at + 1].start)} aria-label="Week after" className="text-button flex min-w-11 items-center justify-center desk:min-w-8"><Arrow d="M4.5 2.5L8 6 4.5 9.5" /></Link>}
        {!isThisWeek && <Link href="/food/progress" className="link px-2">This week</Link>}
        <p className="text-sm text-muted sm:ml-auto">Logged on {week.loggedDays} of {ownDays.length} days{!isThisWeek && withTarget.length > 0 && `, ${met} of ${withTarget.length} targets met`}</p>
      </div>

      {isShortWeek(week.start) && <p className="mt-1 text-sm text-muted">A short week, because the year starts on January 1. {isThisWeek ? `Targets count from ${fromText}.` : "It has no targets."}</p>}

      <div aria-hidden className="habit-row table-head mt-3">
        {["Habit", "Target", ...days.map((d) => formatDate(d, { weekday: "narrow" })), "Result"].map((name, i) => <span key={i} className={`py-1 ${i > 1 && i < 9 ? `text-center ${days[i - 2] === now && isThisWeek ? "underline underline-offset-4" : ""}` : "px-2"}`}>{name}</span>)}
      </div>
      <section aria-label="Focus" className="max-lg:mt-5"><h2 className="category-row">Focus</h2>{!focus.length && <p className="px-2 py-2 text-sm text-muted">No habits here. Move one from Other habits, and it also shows on the Food log.</p>}<ul>{focus.map(row)}</ul>{isThisWeek && <AddHabit isFocus hidden={hidden} />}</section>
      <section aria-label="Other habits" className="max-lg:mt-8"><h2 className="category-row">Other habits</h2><ul>{habits.filter((h) => !h.focus).map(row)}</ul>{isThisWeek && <AddHabit isFocus={false} hidden={hidden} />}</section>

      <section aria-label="Last weeks" className="mt-10">
        <h2>Last {lastWeeks.length} weeks</h2>
        <p className="mt-1 text-sm text-muted">Green with a tick means that the target of that week was met. The next step of a target starts after you met the current one in 3 of the last 4 weeks. Until then, you stay on the same step.</p>
        <div className="weeks-row mt-3 bg-(--table-head) font-bold text-white">
          <span aria-hidden className="px-2 py-1 text-xl max-lg:hidden">Habit</span>
          {lastWeeks.map((w) => <Link key={w.start} href={link(w.start)} aria-label={`Week of ${shortDate(w.start)}`} aria-current={w === week ? "true" : undefined} className={`flex min-h-11 items-center justify-center text-center text-xs leading-tight hover:underline lg:min-h-9 ${w === week ? "underline underline-offset-4" : ""}`}>{shortDate(w.start)}</Link>)}
          <span aria-hidden className="px-2 py-1 text-xl max-lg:hidden" style={{ gridColumn: 10 }}>Next step</span>
        </div>
        <ul>
          {habits.map((habit) => {
            const step = isThisWeek ? next[habit.key] : undefined;
            return (
              <li key={habit.key} className="weeks-row row items-stretch text-sm max-lg:py-2">
                <p className="font-medium max-lg:col-span-8 max-lg:pb-1 wrap-anywhere lg:self-center lg:px-2 lg:py-1.5">{habit.name}</p>
                {lastWeeks.map((w) => <WeekCell key={w.start} week={w} habit={habit.key} thisWeek={thisWeek} />)}
                <p className="text-xs text-muted max-lg:col-span-8 max-lg:pt-1 lg:col-start-10 lg:flex lg:items-center lg:border-l lg:border-line lg:px-2 lg:py-1.5">{step && <span>{targetText(habit, step.amount)}, from {shortDate(step.startDate)}{step.weeksMet !== null && step.startDate <= now && `. Met in ${step.weeksMet} of the 3 weeks needed`}</span>}</p>
              </li>
            );
          })}
        </ul>
      </section>
    </>
  );
}

// a day with the food: green when it is good to have, orange when it is something to limit
function Day({ count, habit, date, now }: { count: number; habit: Habit; date: string; now: string }) {
  const color = !count ? "text-muted" : habit.rule === "at least" ? "bg-(--tag-green) text-(--tag-green-ink)" : "bg-(--tag-orange) text-(--tag-orange-ink)";
  const text = count && (habit.unit === "meals" ? count : habit.rule === "at least" ? <Tick /> : "1");
  return (
    <div className="flex flex-col max-lg:pt-1.5 lg:border-l lg:border-line">
      <span aria-hidden className={`pb-0.5 text-center text-xs lg:hidden ${date === now ? "font-bold" : "text-muted"}`}>{formatDate(date, { weekday: "narrow" })}</span>
      <span className={`flex min-h-7 flex-1 items-center justify-center max-lg:mx-0.5 max-lg:rounded-sm ${!count ? "max-lg:bg-sidebar" : ""} ${color}`}><span className="sr-only">{formatDate(date, { weekday: "long" })}: {count ? (habit.unit === "meals" ? "" : "yes") : date > now ? "not yet" : "no"} </span>{text || ""}</span>
    </div>
  );
}
