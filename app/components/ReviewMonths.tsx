import Link from "next/link";
import { formatDate } from "@/lib/format";
import { Tick } from "./FoodTags";

const twoDigits = (month: number) => String(month).padStart(2, "0");

// the 12 months of a year as one line, dark for the months that have started, with a tick for the ones with notes
export function ReviewMonths({ year, month, now, noted }: { year: number; month: number; now: string; noted: number[] }) {
  return (
    <nav aria-label={`Reviews of ${year}`} className="mt-5 grid grid-cols-6 gap-y-3 sm:grid-cols-12">
      {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => {
        const start = `${year}-${twoDigits(m)}-01`;
        const current = m === month;
        return (
          <Link key={m} href={`/${year}/${twoDigits(m)}/review`} aria-current={current ? "page" : undefined} className={`group flex min-h-11 flex-col text-center text-sm desk:min-h-9 ${current ? "font-bold" : "text-muted hover:text-ink"}`}>
            <span aria-hidden className={`relative block h-1 ${start <= now ? "bg-ink" : "bg-line"}`}>{current && <span className="absolute top-1/2 left-1/2 z-1 size-3.5 -translate-1/2 rounded-full border-[3px] border-paper bg-ink outline-2 outline-ink" />}</span>
            <span className="flex flex-1 items-center justify-center gap-1 pt-2 underline decoration-transparent underline-offset-4 group-hover:decoration-control-border">{formatDate(start, { month: "short" })}{noted.includes(m) && <><Tick /><span className="sr-only">, has notes</span></>}</span>
          </Link>
        );
      })}
    </nav>
  );
}
