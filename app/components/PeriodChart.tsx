import { formatDate, formatNumber } from "@/lib/format";
import type { Period, PeriodResult } from "@/lib/progress";

// one bar for each period, with a line at its target. The table below it has the same results in words.
export function PeriodChart({ results, period, now }: { results: PeriodResult[]; period: Period; now: string }) {
  const highest = Math.max(1, ...results.flatMap((r) => [r.total, r.target]));
  const height = (amount: number) => `${(Math.max(0, amount) / highest) * 100}%`;
  const few = results.length <= 13;

  function label(r: PeriodResult, i: number) {
    if (period === "quarter") return `Q${r.quarter}`;
    if (period === "week" && few) return formatDate(r.start, { month: "short", day: "numeric" });
    return period === "month" || r.month !== results[i - 1]?.month ? formatDate(r.start, { month: "short" }) : "";
  }

  return (
    <div aria-hidden className="mt-6 mb-4">
      <div className={`figures flex ${few ? "gap-1.5" : "gap-px sm:gap-0.5"}`}>
        {results.map((r, i) => {
          const isNow = r.start <= now && now <= r.end;
          return (
            <div key={r.start} className="min-w-0 flex-1 text-xs">
              <div className="relative mt-5 h-28 border-b border-control-border">
                <div className={`absolute inset-x-0 bottom-0 rounded-t-[3px] ${isNow || r.end < now ? "bg-mark" : ""}`} style={{ height: height(r.total) }}>
                  {few && r.logCount > 0 && <span className="absolute -top-5 left-1/2 z-1 hidden -translate-x-1/2 rounded-[3px] bg-paper px-0.5 sm:block">{formatNumber(r.total)}</span>}
                </div>
                {r.target > 0 && <div className={`absolute inset-x-0 border-t-2 ${r.start > now || r.met ? "border-soft" : "border-control-border"}`} style={{ bottom: height(r.target) }} />}
              </div>
              <div className={`mt-1 h-5 rounded-[3px] whitespace-nowrap ${isNow ? "bg-now font-bold text-on-now" : "text-muted"} ${few ? "overflow-hidden text-center" : ""}`}>{label(r, i)}</div>
            </div>
          );
        })}
      </div>
      <p className="mt-1 text-sm text-muted">Each bar is one {period}. The line across it is the target.</p>
    </div>
  );
}
