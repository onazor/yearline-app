import Link from "next/link";
import { roundPeso } from "@/lib/budget";
import { peso } from "@/lib/format";
import { addDays, nextPeriodStart } from "@/lib/progress";

// the bar is blue up to the limit and red after it, so its red part is how much was too much. The text next to it says the same
export function LimitBar({ spent, limit, className = "h-1.5" }: { spent: number; limit: number; className?: string }) {
  const whole = Math.max(spent, limit, 1);
  const within = Math.max(0, Math.min(spent, limit));
  return (
    <div aria-hidden className={`flex gap-0.5 overflow-hidden rounded-full bg-line ${className}`}>
      {within > 0 && <div style={{ width: `${(within / whole) * 100}%` }} className="rounded-full bg-accent" />}
      {spent > limit && <div className="flex-1 rounded-full bg-(--over)" />}
    </div>
  );
}

// the total of a month in large numbers, with what is left of its limit
export function SpendingSummary({ spent, limit, month, today, link, children }: { spent: number; limit: number | null; month: string | null; today: string; link?: string; children: React.ReactNode }) {
  const left = limit === null ? 0 : roundPeso(limit - spent);
  // how much can still be spent each day, only in the current month
  const daysLeft = month && today.startsWith(month) ? Number(addDays(nextPeriodStart(`${month}-01`, "month"), -1).slice(8)) - Number(today.slice(8)) + 1 : 0;
  const leftText = limit !== null && <><span className={`text-lg font-semibold tabular-nums ${left < 0 ? "text-signal-error" : ""}`}>{peso(Math.abs(left))}</span> {left < 0 ? "over the limit of" : "left of"} {peso(limit)}</>;
  return (
    <section aria-label="Summary" className="mt-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <p><span className="text-3xl font-bold tracking-tight tabular-nums">{peso(spent)}</span> <span className="text-sm text-muted">{children}</span></p>
        {leftText && <p className="text-sm">{link ? <Link href={link} className="title-link font-normal">{leftText}</Link> : leftText}</p>}
      </div>
      {limit !== null && <LimitBar spent={spent} limit={limit} className="mt-2 h-2.5" />}
      {limit !== null && left > 0 && daysLeft > 0 && <p className="mt-1.5 text-sm text-muted">About {peso(Math.floor(left / daysLeft))} a day for the {daysLeft === 1 ? "last day" : `${daysLeft} days left`} of this month</p>}
    </section>
  );
}
