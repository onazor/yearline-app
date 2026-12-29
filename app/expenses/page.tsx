import { and, eq, min } from "drizzle-orm";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { CategoryTabs } from "@/app/components/CategoryTabs";
import { ExpenseFilters } from "@/app/components/ExpenseFilters";
import { ExpenseTable } from "@/app/components/ExpenseTable";
import { NewExpenseButton } from "@/app/components/NewExpenseButton";
import { requireLogin } from "@/lib/auth";
import { budgetRows, budgetTotal, roundPeso } from "@/lib/budget";
import { expenses as expenseRows, limits } from "@/lib/expense-schema";
import { addUpExpenses, findCategories, findExpenses, matching, nameHas } from "@/lib/expenses";
import { expensesDb } from "@/lib/expenses-db";
import { filterQuery, onlyMonth, readFilters, startFilters } from "@/lib/filters";
import { formatDate, formatNumber, peso } from "@/lib/format";
import { today, yearOf } from "@/lib/progress";

export const metadata: Metadata = { title: "Expenses" };

export default async function ExpensesPage({ searchParams }: PageProps<"/expenses">) {
  await requireLogin();
  const query = await searchParams;
  const now = today();
  const search = String(query.q ?? "").trim();
  const newestFirst = query.sort === "newest";

  // the filters in the address, or else the last ones used on this device, or else this month
  const saved = (await cookies()).get("expense-filters")?.value ?? "";
  const asked = new URLSearchParams([...[query.filter ?? []].flat().map((f) => ["filter", f]), ...(query.match === "any" ? [["match", "any"]] : [])]);
  const filters = readFilters(asked) ?? readFilters(new URLSearchParams(saved)) ?? startFilters;

  const categories = await findCategories();
  const category = categories.find((c) => c.name === query.category);
  const where = and(category && eq(expenseRows.categoryId, category.id), search ? nameHas(search) : matching(filters, now));
  // a long table shows its first rows, and the rest after a click
  const most = query.all ? 100_000 : 300;
  const [expenses, { count, total }, allLimits, [{ first }]] = await Promise.all([findExpenses(where, newestFirst, most), addUpExpenses(where), expensesDb.select().from(limits), expensesDb.select({ first: min(expenseRows.date) }).from(expenseRows)]);

  // a limit is for one month, of all categories or of the chosen one
  const month = search ? null : onlyMonth(filters, now);
  const limit = month ? budgetTotal(budgetRows(category ? [category] : categories, allLimits, new Map(), month)).limit : null;
  const left = limit === null ? 0 : roundPeso(limit - total);

  function link(changes: Record<string, string>) {
    const values = { category: category?.name ?? "", sort: newestFirst ? "newest" : "", q: search, ...changes };
    return `/expenses?${new URLSearchParams([...Object.entries(values).filter(([, value]) => value), ...filterQuery(filters)])}`;
  }

  // a new expense starts with today, or with a day of the month in the table
  const lastDate = (newestFirst ? expenses[0] : expenses.at(-1))?.date;
  const newDate = !month || now.startsWith(month) ? now : lastDate ?? `${month}-01`;
  const thisYear = yearOf(now);
  const years = Array.from({ length: thisYear + 2 - yearOf(first ?? now) }, (_, i) => thisYear + 1 - i);

  const order = <Link href={link({ sort: newestFirst ? "" : "newest" })} scroll={false} aria-label={`Date, ${newestFirst ? "newest" : "oldest"} first`} className="filter filter-on"><svg aria-hidden viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" className="size-3"><path d={newestFirst ? "M6 2v8M3 7l3 3 3-3" : "M6 10V2M3 5l3-3 3 3"} /></svg>Date</Link>;

  return (
    <>
      <div className="flex items-center justify-between gap-4"><h1>Expenses</h1>{!search && <NewExpenseButton />}</div>
      <div className="mt-4"><CategoryTabs current={category?.name ?? "All expenses"} tabs={[{ name: "All expenses", href: link({ category: "" }) }, ...categories.map((c) => ({ name: c.name, href: link({ category: c.name }) }))]} /></div>

      <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-line pt-3">
        {search ? order : <ExpenseFilters current={filters} categories={categories} years={years}>{order}</ExpenseFilters>}
        <form action="/expenses" role="search" className="flex max-sm:basis-full sm:ml-auto">
          {category && <input type="hidden" name="category" value={category.name} />}
          {newestFirst && <input type="hidden" name="sort" value="newest" />}
          {filterQuery(filters).map(([name, value], i) => <input key={i} type="hidden" name={name} value={value} />)}
          <input key={search} type="search" name="q" defaultValue={search} placeholder="Search all years" aria-label="Search all expenses" className="field sm:w-44" />
        </form>
        {search && <Link href={link({ q: "" })} className="link">Clear search</Link>}
      </div>

      <p className="mt-3 mb-1 text-sm">
        <span className="text-lg font-semibold tabular-nums">{peso(total)}</span> {search && <>in all years for “{search}”, </>}{month && `in ${formatDate(`${month}-01`, { month: "long", year: "numeric" })}, `}{formatNumber(count)} {count === 1 ? "expense" : "expenses"}
        {limit !== null && <>, <Link href={`/expenses/budget?month=${month}`} className="text-muted underline decoration-control-border underline-offset-4 hover:text-ink">{left < 0 ? `${peso(-left)} over the limit of ${peso(limit)}` : `${peso(left)} left of ${peso(limit)}`}</Link></>}
      </p>

      {!count && <p className="py-3 text-sm text-muted">{search ? "No expense has this name." : month ? "Nothing here yet. Add the first one below." : "No expenses match these filters."}</p>}
      <ExpenseTable key={`${category?.id} ${search} ${filterQuery(filters)}`} expenses={expenses} categories={categories} newDate={newDate} category={category?.name ?? ""} newestFirst={newestFirst} canAdd={!search} count={count} total={total}>
        {count > expenses.length && <Link href={link({ all: "1" })} scroll={false} className="link px-2">Show all {formatNumber(count)} expenses</Link>}
      </ExpenseTable>
    </>
  );
}
