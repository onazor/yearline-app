import type { PeriodResult } from "@/lib/progress";

export type Mark = { share: number; started: boolean };

export const periodMark = (r: PeriodResult, now: string): Mark => ({ share: r.target ? r.total / r.target : r.logCount ? 1 : 0, started: r.start <= now });

// one mark for each week, month, quarter, or step (round), filled by the share that is done
// the text next to the marks says the same thing, so screen readers skip them
export function Marks({ marks, round }: { marks: Mark[]; round?: boolean }) {
  return (
    <div aria-hidden className="flex h-4 items-center gap-0.5">
      {marks.map((m, i) => (
        <span key={i} className={`relative overflow-hidden ${round ? "size-3.5 rounded-full" : "h-full flex-1 rounded-[3px]"} ${m.started ? "bg-soft" : "border border-control-border/50"}`}>
          <span className="absolute inset-x-0 bottom-0 bg-mark" style={{ height: `${Math.min(1, Math.max(0, m.share)) * 100}%` }} />
        </span>
      ))}
    </div>
  );
}
