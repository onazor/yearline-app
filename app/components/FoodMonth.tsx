import Link from "next/link";
import { habitMonth, isShortWeek, monthWeeks, targetText, weekMonth, type FoodWeek, type Habit } from "@/lib/food";
import { formatDate } from "@/lib/format";
import { addDays } from "@/lib/progress";
import { AddHabit } from "./AddHabit";
import { Arrow, WeekCell } from "./FoodCells";
import { Tick } from "./FoodTags";
import { FoodTargetForm } from "./FoodTargetForm";
import { HabitMenu } from "./HabitMenu";
import { MonthSelect } from "./MonthSelect";

const shortDate = (date: string) => formatDate(date, { month: "short", day: "numeric" });
const monthName = (month: string, options: Intl.DateTimeFormatOptions = { month: "long", year: "numeric" }) => formatDate(`${month}-01`, options);
const oneDecimal = (n: number) => String(Math.round(n * 10) / 10);
const link = (month: string) => `/food/progress?month=${month}`;
const monthBefore = (month: string) => addDays(`${month}-01`, -1).slice(0, 7);

// the habits in the weeks of a month, then the last months next to each other. dates has the days with entries
export function FoodMonth({ habits, month, weeks, thisWeek, targetsNow, from, years, dates, hidden }: { habits: Habit[]; month: string; weeks: FoodWeek[]; thisWeek: string; targetsNow: FoodWeek["results"]; from: string; years: number[]; dates: Set<string>; hidden: string[] }) {
  const starts = monthWeeks(month);
  const thisMonth = weekMonth(thisWeek);
  const isThisMonth = month === thisMonth;
  const byStart = new Map(weeks.map((w) => [w.start, w]));
  const finished = starts.filter((start) => start < thisWeek && !isShortWeek(start)).length;
  const daysInMonth = Number(addDays(`${addDays(`${month}-28`, 4).slice(0, 7)}-01`, -1).slice(8));
  const loggedDays = [...dates].filter((date) => date.startsWith(month)).length;
  const before = monthBefore(month);
  const after = addDays(`${month}-28`, 4).slice(0, 7);
  const months = [...new Set(weeks.map((w) => weekMonth(w.start)))].filter((m) => m <= month).slice(-8);

  function row(habit: Habit) {
    const { average, met, weeks: count, isMet } = habitMonth(weeks, habit.key, month, thisWeek);
    // a target can change inside a month, and then both numbers are shown
    const amounts = [...new Set(starts.flatMap((start) => byStart.get(start)?.results[habit.key].target ?? []))];
    return (
      <li key={habit.key} className="month-row group row items-stretch py-2 text-sm lg:py-0">
        <div className="relative flex items-center justify-between gap-1 max-lg:col-span-5 lg:pl-2"><p className="min-w-0 font-medium wrap-anywhere max-lg:text-base lg:py-1.5">{habit.name}</p><HabitMenu habit={habit.key} name={habit.name} isFocus={!!habit.focus} isOwn={!!habit.isOwn} /></div>
        <div className="max-lg:col-span-3 lg:border-l lg:border-line">{isThisMonth ? <FoodTargetForm habit={habit.key} name={habit.name} rule={habit.rule} unit={habit.unit} amount={targetsNow[habit.key].target} from={from} /> : <p className="flex h-full items-center py-1.5 lg:px-2">{amounts.length > 1 ? `${habit.rule} ${amounts.join(", then ")} ${habit.unit}` : targetText(habit, amounts[0] ?? null)}</p>}</div>
        <p className={`flex items-center gap-1 max-lg:col-span-2 max-lg:justify-end lg:order-2 lg:border-l lg:border-line lg:px-2 ${isMet ? "font-semibold" : "text-muted"}`}>{count > 0 && <>{isMet && <Tick />}<span>{met} of {count}<span className="lg:max-xl:sr-only"> {count === 1 ? "week" : "weeks"}</span></span></>}</p>
        <p className="flex items-center tabular-nums max-lg:order-1 max-lg:col-span-5 max-lg:pt-1 lg:order-1 lg:border-l lg:border-line lg:px-2">{average !== null && <><span className="text-muted lg:sr-only">Average per week:&nbsp;</span>{oneDecimal(average)}</>}</p>
        {Array.from({ length: 5 }, (_, i) => {
          const week = byStart.get(starts[i]);
          return week ? <WeekCell key={i} week={week} habit={habit.key} thisWeek={thisWeek} /> : <span key={i} className="lg:border-l lg:border-line" />;
        })}
      </li>
    );
  }

  return (
    <>
      <div className="mt-3 flex flex-wrap items-center gap-x-1 gap-y-2">
        {before >= weekMonth(weeks[0].start) && <Link href={link(before)} aria-label="Month before" className="text-button flex min-w-11 items-center justify-center desk:min-w-8"><Arrow d="M7.5 2.5L4 6l3.5 3.5" /></Link>}
        <MonthSelect month={month} years={years} path="/food/progress" label="Month of the progress" />
        {month < thisMonth && <Link href={link(after)} aria-label="Month after" className="text-button flex min-w-11 items-center justify-center desk:min-w-8"><Arrow d="M4.5 2.5L8 6 4.5 9.5" /></Link>}
        {!isThisMonth && <Link href={link(thisMonth)} className="link px-2">This month</Link>}
        <p className="text-sm text-muted sm:ml-auto">Logged on {loggedDays} of {daysInMonth} days</p>
      </div>
      {!finished && <p className="mt-3 text-sm text-muted">No week of {monthName(month)} is finished yet. The averages start after the first one.</p>}

      <div className="month-row sticky top-0 z-1 mt-3 bg-(--table-head) font-bold text-white">
        {["Habit", "Target"].map((name) => <span key={name} aria-hidden className="px-2 py-1 text-xl max-lg:hidden">{name}</span>)}
        {Array.from({ length: 5 }, (_, i) => (starts[i] && byStart.has(starts[i]) ? <Link key={i} href={`/food/progress?week=${starts[i]}`} aria-label={`Week of ${shortDate(starts[i])}`} className={`flex items-center min-h-11 justify-center text-center text-xs leading-tight underline-offset-4 lg:min-h-9 hover:underline ${starts[i] === thisWeek ? "underline" : ""}`}>{shortDate(starts[i])}</Link> : <span key={i} aria-hidden className="flex items-center justify-center text-center text-xs leading-tight">{starts[i] && shortDate(starts[i])}</span>))}
        {["Average", "Met"].map((name) => <span key={name} aria-hidden className="px-2 py-1 text-xl max-lg:hidden">{name}</span>)}
      </div>
      <section aria-label="Focus" className="max-lg:mt-5"><h2 className="category-row">Focus</h2>{!habits.some((h) => h.focus) && <p className="px-2 py-2 text-sm text-muted">No habits here. Move one from Other habits, and it also shows on the Food log.</p>}<ul>{habits.filter((h) => h.focus).map(row)}</ul>{isThisMonth && <AddHabit isFocus hidden={hidden} />}</section>
      <section aria-label="Other habits" className="max-lg:mt-8"><h2 className="category-row">Other habits</h2><ul>{habits.filter((h) => !h.focus).map(row)}</ul>{isThisMonth && <AddHabit isFocus={false} hidden={hidden} />}</section>

      {months.length > 0 && (
        <section aria-label="Last months" className="mt-10">
          <h2>{months.length === 1 ? "This month" : `Last ${months.length} months`}</h2>
          <p className="mt-1 text-sm text-muted">Each number is the average per week. Green with a tick means that the target was met in at least 3 weeks. A week belongs to the month with most of its days, and only finished weeks count. Short weeks around New Year do not count.</p>
          <div className="weeks-row mt-3 bg-(--table-head) font-bold text-white">
            <span aria-hidden className="px-2 py-1 text-xl max-lg:hidden">Habit</span>
            {months.map((m) => <Link key={m} href={link(m)} aria-label={monthName(m, { month: "short", year: "numeric" })} aria-current={m === month ? "true" : undefined} className={`flex min-h-11 items-center justify-center text-sm underline-offset-4 hover:underline lg:min-h-9 ${m === month ? "underline" : ""}`}>{monthName(m, { month: "short" })}</Link>)}
            <span aria-hidden className="px-2 py-1 text-xl max-lg:hidden" style={{ gridColumn: 10 }}>Change</span>
          </div>
          <ul>
            {habits.map((habit) => {
              const results = months.map((m) => ({ month: m, ...habitMonth(weeks, habit.key, m, thisWeek) }));
              const [now, last] = [results.at(-1)!, results.at(-2)];
              const change = now.month === month && now.average !== null && last && last.average !== null ? Math.round((now.average - last.average) * 10) / 10 : null;
              return (
                <li key={habit.key} className="weeks-row row items-stretch text-sm max-lg:py-2">
                  <p className="font-medium max-lg:col-span-8 max-lg:pb-1 wrap-anywhere lg:self-center lg:px-2 lg:py-1.5">{habit.name}</p>
                  {results.map((r) => <div key={r.month} className={`relative flex min-h-9 items-center justify-center tabular-nums max-lg:mx-0.5 max-lg:rounded-sm lg:border-l lg:border-line ${r.isMet ? "bg-(--tag-green) font-medium text-(--tag-green-ink)" : "text-muted max-lg:bg-sidebar"}`}><span className="sr-only">{monthName(r.month)}: </span>{r.average === null ? <><span aria-hidden>-</span><span className="sr-only">no finished week</span></> : oneDecimal(r.average)}{r.isMet && <><span className="sr-only">, met</span><Tick className="absolute top-0.5 right-0.5 size-2 lg:top-1 lg:right-1 lg:size-3" /></>}</div>)}
                  <p className="text-xs text-muted max-lg:col-span-8 max-lg:pt-1 lg:col-start-10 lg:flex lg:items-center lg:border-l lg:border-line lg:px-2 lg:py-1.5">{change !== null && (change ? `${oneDecimal(Math.abs(change))} ${change > 0 ? "more" : "fewer"} ${habit.unit} than in ${monthName(last!.month, { month: "short" })}` : `Same as in ${monthName(last!.month, { month: "short" })}`)}</p>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </>
  );
}
