import { addDays } from "@/lib/progress";

// Monday to Sunday, filled on the days with a log, and today has a mark under it
export function WeekDays({ start, loggedDates, now }: { start: string; loggedDates: string[]; now: string }) {
  return (
    <div aria-hidden className="mt-1.5 flex gap-1 text-xs">
      {[..."MTWTFSS"].map((letter, i) => {
        const date = addDays(start, i);
        const logged = loggedDates.includes(date);
        return (
          <span key={date} className={`border-b-3 pb-0.5 ${date === now ? "border-now" : "border-transparent"}`}>
            <span className={`flex size-6 items-center justify-center rounded-[3px] transition-colors duration-300 ${logged ? "bg-mark font-bold text-on-mark" : date <= now ? "bg-soft text-ink" : "border border-soft text-muted"}`}>{letter}</span>
          </span>
        );
      })}
    </div>
  );
}
