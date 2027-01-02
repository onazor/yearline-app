import { and, eq, min } from "drizzle-orm";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { CategoryTabs } from "@/app/components/CategoryTabs";
import { ExpenseTable } from "@/app/components/ExpenseTable";
import { NewExpenseButton } from "@/app/components/NewExpenseButton";
import { LimitBar } from "@/app/components/SpendingSummary";
import { TableFilters } from "@/app/components/TableFilters";
import { requireLogin } from "@/lib/auth";
import { roundPeso } from "@/lib/budget";
import { addUpExpenses, findExpenses, findIncomeCategories, incomeTable, matching, nameHas } from "@/lib/expenses";
import { expensesDb } from "@/lib/expenses-db";
import { filterQuery, isReady, onlyDates, periodDates, readFilters, startIncome } from "@/lib/filters";
import { formatDate, formatNumber, peso } from "@/lib/format";
import { today, yearOf } from "@/lib/progress";

export const metadata: Metadata = { title: "Income" };

// works like the Expenses page, and also shows what is left after the expenses of the same dates
export default async function IncomePage({ searchParams }: PageProps<"/income">) {
  await requireLogin();
  const query = await searchParams;
  const now = today();
  const search = String(query.q ?? "").trim();
  const newestFirst = query.sort === "newest";

  // the filters in the address, or else the last ones used on this device, or else this year
  const saved = (await cookies()).get("income-filters")?.value ?? "";
  const asked = new URLSearchParams([...[query.filter ?? []].flat().map((f) => ["filter", f]), ...(query.match === "any" ? [["match", "any"]] : [])]);
  const filters = readFilters(asked, "income") ?? readFilters(new URLSearchParams(saved), "income") ?? startIncome;

  const categories = await findIncomeCategories();
  const category = categories.find((c) => c.name === query.category);
  const where = and(category && eq(incomeTable.categoryId, category.id), search ? nameHas(search, incomeTable) : matching(filters, now, incomeTable));
  // a long table shows its first rows, and the rest after a click
  const most = query.all ? 100_000 : 300;
  const canCompare = !search && !category && onlyDates(filters);
  const [rows, { count, total }, spent, [{ first }]] = await Promise.all([findExpenses(where, newestFirst, most, incomeTable), addUpExpenses(where, incomeTable), canCompare ? addUpExpenses(matching(filters, now)) : null, expensesDb.select({ first: min(incomeTable.date) }).from(incomeTable)]);
  const left = spent ? roundPeso(total - spent.total) : 0;

  // the dates of the table when its only filter is a period, such as a month or a year
  const ready = filters.filters.filter(isReady);
  const period = !search && ready.length === 1 && ready[0].property === "date" && ready[0].operator === "in" ? periodDates(ready[0].value, now) : null;
  const isYear = period?.from.endsWith("-01-01") && period.to.endsWith("-12-31");
  const isMonth = period?.from.endsWith("-01") && period.from.slice(0, 7) === period.to.slice(0, 7);
  const periodName = isYear ? `in ${yearOf(period!.from)}, ` : isMonth ? `in ${formatDate(period!.from, { month: "long", year: "numeric" })}, ` : "";

  function link(changes: Record<string, string>) {
    const values = { category: category?.name ?? "", sort: newestFirst ? "newest" : "", q: search, ...changes };
    return `/income?${new URLSearchParams([...Object.entries(values).filter(([, value]) => value), ...filterQuery(filters)])}`;
  }

  // new income starts with today, or with a day of the period in the table
  const lastDate = (newestFirst ? rows[0] : rows.at(-1))?.date;
  const newDate = query.new || !period || (now >= period.from && now <= period.to) ? now : lastDate ?? period.from;
  const thisYear = yearOf(now);
  const years = Array.from({ length: thisYear + 2 - yearOf(first ?? now) }, (_, i) => thisYear + 1 - i);

  const order = <Link href={link({ sort: newestFirst ? "" : "newest" })} scroll={false} aria-label={`Date, ${newestFirst ? "newest" : "oldest"} first`} className="filter filter-on"><svg aria-hidden viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" className="size-3"><path d={newestFirst ? "M6 2v8M3 7l3 3 3-3" : "M6 10V2M3 5l3-3 3 3"} /></svg>Date</Link>;

  return (
    <>
      <div className="flex items-center justify-between gap-4"><h1>Income</h1>{!search && <NewExpenseButton text="Add income" />}</div>
      <div className="mt-4"><CategoryTabs current={category?.name ?? "All income"} tabs={[{ name: "All income", href: link({ category: "" }) }, ...categories.map((c) => ({ name: c.name, href: link({ category: c.name }), color: c.color, icon: c.icon }))]} /></div>

      <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-line pt-3">
        {search ? order : <TableFilters table="income" current={filters} categories={categories} years={years}>{order}</TableFilters>}
        <form action="/income" role="search" className="flex max-sm:basis-full sm:ml-auto">
          {category && <input type="hidden" name="category" value={category.name} />}
          {newestFirst && <input type="hidden" name="sort" value="newest" />}
          {filterQuery(filters).map(([name, value], i) => <input key={i} type="hidden" name={name} value={value} />)}
          <input key={search} type="search" name="q" defaultValue={search} placeholder="Search all years" aria-label="Search all income" className="field sm:w-44" />
        </form>
        {search && <Link href={link({ q: "" })} className="link">Clear search</Link>}
      </div>

      <section aria-label="Summary" className="mt-4">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
          <p><span className="text-3xl font-bold tracking-tight tabular-nums">{peso(total)}</span> <span className="text-sm text-muted">{search && <>in all years for “{search}”, </>}{periodName}{formatNumber(count)} {count === 1 ? "entry" : "entries"}</span></p>
          {spent && (total !== 0 || spent.total !== 0) && <p className="text-sm"><Link href={`/expenses?${new URLSearchParams(filterQuery(filters))}`} className="title-link font-normal"><span className="text-lg font-semibold tabular-nums">{peso(Math.abs(left))}</span> {left < 0 ? "more spent than earned, with" : "left after"} {peso(spent.total)} of expenses</Link></p>}
        </div>
        {spent && total > 0 && <LimitBar spent={spent.total} limit={total} className="mt-2 h-2.5" />}
      </section>

      {!count && <p className="pt-4 text-sm text-muted">{search ? "No income has this name." : period ? "Nothing here yet. Add the first one below." : "No income matches these filters."}</p>}
      <ExpenseTable kind="income" key={`${category?.id} ${search} ${filterQuery(filters)}`} expenses={rows} categories={categories} newDate={newDate} category={category?.name ?? ""} newestFirst={newestFirst} canAdd={!search} startNew={!!query.new} count={count} total={total}>
        {count > rows.length && <Link href={link({ all: "1" })} scroll={false} className="link px-2">Show all {formatNumber(count)} entries</Link>}
      </ExpenseTable>
    </>
  );
}
