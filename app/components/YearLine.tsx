import Link from "next/link";
import { formatDate } from "@/lib/format";
import { monthOf, yearOf } from "@/lib/progress";

// the year as a line of 12 months, dark up to today, with the result of each quarter under it
export function YearLine({ year, now, quarters }: { year: number; now: string; quarters: { planned: number; met: number }[] }) {
  const isNow = yearOf(now) === year;
  const month = monthOf(now);
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  // how many quarters have passed, such as 0.16 on January 15. Every month is equally wide
  const passed = isNow ? (month - 1 + Number(now.slice(8)) / daysInMonth) / 3 : yearOf(now) > year ? 4 : 0;
  return (
    <nav aria-label={`Quarters of ${year}`} className="grid grid-cols-4 max-xl:order-2 max-xl:basis-full xl:flex-1">
      {quarters.map(({ planned, met }, i) => {
        const share = Math.min(1, Math.max(0, passed - i));
        const current = isNow && Math.ceil(month / 3) === i + 1;
        return (
          <Link key={i} href={`/${year}/q${i + 1}`} className="group border-line pb-1 not-first:border-l">
            <span aria-hidden className="grid grid-cols-3 pb-2 text-xs text-muted max-sm:hidden">
              {[1, 2, 3].map((m) => <span key={m} className={`pl-2 ${i ? "" : "first:pl-0"} ${isNow && month === i * 3 + m ? "font-bold text-ink" : ""}`}>{formatDate(`${year}-${String(i * 3 + m).padStart(2, "0")}-01`, { month: "short" })}</span>)}
            </span>
            <span aria-hidden className="relative block h-1 bg-line">
              <span style={{ width: `${share * 100}%` }} className="block h-full bg-ink" />
              {current && <span style={{ left: `${share * 100}%` }} className="absolute top-1/2 z-1 size-3.5 -translate-1/2 rounded-full border-[3px] border-paper bg-ink outline-2 outline-ink" />}
            </span>
            <span className={`flex flex-wrap items-baseline gap-x-2 pt-2 pr-1 ${i ? "pl-2" : ""}`}>
              <span className="text-lg leading-snug font-bold underline decoration-transparent underline-offset-4 group-hover:decoration-control-border">Q{i + 1}{current && <span className="sr-only">, current quarter</span>}</span>{" "}
              <span className="text-xs text-muted">{!planned ? "Nothing planned" : passed > i || met ? `${met} of ${planned} achieved` : `${planned} ${planned === 1 ? "goal" : "goals"}`}</span>
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
