import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { BudgetRow, NewCategory } from "@/app/components/BudgetRow";
import { ColumnFilters } from "@/app/components/ColumnFilters";
import { SpendingSummary } from "@/app/components/SpendingSummary";
import { requireLogin } from "@/lib/auth";
import { budgetRows, budgetTotal, isMonth } from "@/lib/budget";
import { limits } from "@/lib/expense-schema";
import { findCategories, spentByCategory } from "@/lib/expenses";
import { expensesDb } from "@/lib/expenses-db";
import { budgetColumns, filterBudget, filterQuery, noFilters, readFilters, toSearchParams } from "@/lib/filters";
import { formatDate, peso } from "@/lib/format";
import { addDays, today } from "@/lib/progress";

export const metadata: Metadata = { title: "Budget" };

export default async function BudgetPage({ searchParams }: PageProps<"/expenses/budget">) {
  await requireLogin();
  const query = await searchParams;
  const asked = String(query.month ?? "");
  const thisMonth = today().slice(0, 7);
  const month = isMonth(asked) ? asked : thisMonth;
  const [categories, allLimits, spent] = await Promise.all([findCategories(), expensesDb.select().from(limits), spentByCategory(month)]);
  // the filters in the address, or else the last ones used on this device
  const saved = (await cookies()).get("budget-filters")?.value ?? "";
  const filters = readFilters(toSearchParams(query), budgetColumns) ?? readFilters(new URLSearchParams(saved), budgetColumns) ?? noFilters;
  const allRows = budgetRows(categories, allLimits, spent, month);
  const rows = filterBudget(allRows, filters);
  const total = budgetTotal(rows);
  // categories without a plan or any spending move below the table
  const used = rows.filter((r) => r.limit || r.spent);
  const unused = rows.filter((r) => !r.limit && !r.spent);
  const show = (row: (typeof rows)[number]) => <BudgetRow key={`${row.category.id} ${month}`} row={row} month={month} thisMonth={thisMonth} />;

  const arrow = (to: string, name: string, path: string) => <Link href={`/expenses/budget?${new URLSearchParams([["month", to], ...filterQuery(filters)])}`} aria-label={name} className="flex size-11 items-center justify-center rounded-md hover:bg-hover lg:size-8"><svg aria-hidden viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" className="size-3"><path d={path} /></svg></Link>;

  return (
    <>
      <h1>Budget</h1>
      <div className="mt-4 -ml-2 flex flex-wrap items-center gap-x-1">
        {arrow(addDays(`${month}-01`, -1).slice(0, 7), "Month before", "M7.5 3l-3 3 3 3")}
        <h2 className="min-w-38 text-center">{formatDate(`${month}-01`, { month: "long", year: "numeric" })}</h2>
        {arrow(addDays(`${month}-28`, 4).slice(0, 7), "Month after", "M4.5 3l3 3-3 3")}
        {month !== thisMonth && <Link href="/expenses/budget" className="link ml-2">This month</Link>}
      </div>
      <div className="mt-3"><ColumnFilters current={filters} start={noFilters} columns={budgetColumns} cookie="budget-filters" categories={categories} /></div>
      {!rows.length && <p className="mt-6">No categories match these filters.</p>}
      {rows.length > 0 && <SpendingSummary spent={total.spent} limit={total.limit} month={month} today={today()}>spent{rows.length < allRows.length && ` in ${rows.length} of ${allRows.length} categories`}{total.limit === null && ", and no limits are set for this month"}</SpendingSummary>}

      {used.length > 0 && <>
        <div aria-hidden className="budget-row table-head mt-6">
          {["Category", "Limit", "Spent", "Used", "Balance", "Status"].map((name) => <span key={name} className={`px-2 py-1 ${["Limit", "Spent", "Balance"].includes(name) ? "text-right" : ""}`}>{name}</span>)}
        </div>
        <ul aria-label="Budget" className="max-lg:mt-4 max-lg:border-t max-lg:border-line">{used.map(show)}</ul>
        <div className="budget-row border-t-2 border-ink text-base font-bold tabular-nums max-lg:hidden">
          <span className="p-2">Total</span><span className="p-2 text-right">{total.limit !== null && peso(total.limit)}</span><span className="p-2 text-right">{peso(total.spent)}</span>
          <span className="p-2">{!!total.limit && `${Math.round((total.spent / total.limit) * 100)}%`}</span><span className={`p-2 text-right ${total.balance! < 0 ? "text-signal-error" : ""}`}>{total.balance !== null && peso(total.balance)}</span>
        </div>
      </>}
      {unused.length > 0 && <section aria-label="Not used this month" className="mt-8"><h2>Not used this month</h2><p className="text-sm text-muted">No limit above 0, and nothing spent.</p><ul className="mt-2 border-t border-line">{unused.map(show)}</ul></section>}
      <NewCategory key={month} month={month} />
    </>
  );
}
