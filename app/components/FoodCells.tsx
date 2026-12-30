import type { FoodWeek } from "@/lib/food";
import { formatDate } from "@/lib/format";
import { Tick } from "./FoodTags";

export const Arrow = ({ d }: { d: string }) => <svg aria-hidden viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" className="size-3.5"><path d={d} /></svg>;

// the total of a habit in one week, green with a tick when the target was met
export function WeekCell({ week, habit, thisMonday }: { week: FoodWeek; habit: string; thisMonday: string }) {
  const result = week.results[habit];
  // a limit can still be passed this week, so it is not met before Sunday
  const met = result.met && week.monday < thisMonday;
  return <div className={`relative flex min-h-9 items-center justify-center tabular-nums max-lg:mx-0.5 max-lg:rounded-sm lg:border-l lg:border-line ${met ? "bg-(--tag-green) font-medium text-(--tag-green-ink)" : "text-muted max-lg:bg-sidebar"}`}><span className="sr-only">Week of {formatDate(week.monday, { month: "short", day: "numeric" })}: </span>{week.loggedDays > 0 ? result.total : <><span aria-hidden>-</span><span className="sr-only">no entries</span></>}{met && <><span className="sr-only">, met</span><Tick className="absolute top-0.5 right-0.5 size-2 lg:top-1 lg:right-1 lg:size-3" /></>}</div>;
}
