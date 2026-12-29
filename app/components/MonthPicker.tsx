import Link from "next/link";
import { monthsOf } from "@/lib/budget";
import { formatDate, peso, shortPeso } from "@/lib/format";

// the months of a year with a small bar for what was spent, each one opens its month
export function MonthPicker({ month, year, totals, link, children }: { month: string; year: number; totals: Map<string, number>; link: (month: string) => string; children?: React.ReactNode }) {
  const highest = Math.max(1, ...totals.values());
  const arrow = (to: number, path: string) => <Link href={link(month.length === 4 ? String(to) : `${to}${month.slice(4)}`)} aria-label={`Go to ${to}`} className="nav-item w-11 justify-center lg:w-8"><svg aria-hidden viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" className="size-3"><path d={path} /></svg></Link>;
  return (
    <section aria-label="Months" className="mt-4">
      <div className="flex flex-wrap items-center gap-x-1">
        {arrow(year - 1, "M7.5 3l-3 3 3 3")}<h2>{year}</h2>{arrow(year + 1, "M4.5 3l3 3-3 3")}
        {children}
      </div>
      <ul className="mt-1 grid grid-cols-6 gap-1 lg:grid-cols-12">
        {monthsOf(year).map((m) => {
          const total = totals.get(m) ?? 0;
          const current = m === month;
          return (
            <li key={m}>
              <Link href={link(m)} scroll={false} aria-current={current ? "page" : undefined} title={`${formatDate(`${m}-01`, { month: "long", year: "numeric" })}, ${peso(total)}`} className={`block rounded-md px-1 py-1.5 text-center hover:bg-hover lg:px-2 ${current ? "bg-hover" : ""}`}>
                <span aria-hidden className="mx-auto flex h-9 max-w-8 items-end">{total > 0 && <span style={{ height: `${Math.max(4, (total / highest) * 100)}%` }} className={`w-full rounded-t-sm ${current ? "bg-accent" : "bg-control-border"}`} />}</span>
                <span className={`mt-1 block border-t border-line pt-1 text-sm leading-tight ${current ? "font-semibold" : ""}`}>{formatDate(`${m}-01`, { month: "short" })}</span>
                <span className="block text-xs text-muted">{total ? shortPeso(total) : <span className="sr-only">Nothing spent</span>}&nbsp;</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
