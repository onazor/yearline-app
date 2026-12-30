import { min } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { BudgetRow, NewCategory } from "@/app/components/BudgetRow";
import { MonthSelect } from "@/app/components/MonthSelect";
import { SpendingSummary } from "@/app/components/SpendingSummary";
import { requireLogin } from "@/lib/auth";
import { budgetRows, budgetTotal, isMonth } from "@/lib/budget";
import { expenses, limits } from "@/lib/expense-schema";
import { findCategories, spentByCategory } from "@/lib/expenses";
import { expensesDb } from "@/lib/expenses-db";
import { peso } from "@/lib/format";
import { today, yearOf } from "@/lib/progress";

export const metadata: Metadata = { title: "Budget" };

export default async function BudgetPage({ searchParams }: PageProps<"/expenses/budget">) {
  await requireLogin();
  const asked = String((await searchParams).month ?? "");
  const thisMonth = today().slice(0, 7);
  const month = isMonth(asked) ? asked : thisMonth;
  const [categories, allLimits, spent, [{ first }]] = await Promise.all([findCategories(), expensesDb.select().from(limits), spentByCategory(month), expensesDb.select({ first: min(expenses.date) }).from(expenses)]);
  const rows = budgetRows(categories, allLimits, spent, month);
  const total = budgetTotal(rows);
  // from the first expense to next year, and the year of the page
  const [firstYear, lastYear] = [Math.min(yearOf(first ?? today()), yearOf(month)), Math.max(yearOf(today()) + 1, yearOf(month))];
  const years = Array.from({ length: lastYear - firstYear + 1 }, (_, i) => lastYear - i);
  // categories without a plan or any spending move to a closed list below the table, which is open while the table is empty
  const used = rows.filter((r) => r.limit || r.spent);
  const unused = rows.filter((r) => !r.limit && !r.spent);
  const show = (row: (typeof rows)[number]) => <BudgetRow key={`${row.category.id} ${month}`} row={row} month={month} thisMonth={thisMonth} />;

  return (
    <>
      <h1>Budget</h1>
      <div className="mt-4 flex flex-wrap items-center gap-x-3">
        <MonthSelect month={month} years={years} path="/expenses/budget" label="Month of the budget" />
        {month !== thisMonth && <Link href="/expenses/budget" className="link">This month</Link>}
      </div>
      <SpendingSummary spent={total.spent} limit={total.limit} month={month} today={today()}>spent{total.limit === null && ", and no limits are set for this month"}</SpendingSummary>

      <div aria-hidden className="budget-row table-head mt-6">
        {["Category", "Limit", "Spent", "Used", "Balance", "Status"].map((name) => <span key={name} className={`px-2 py-1 ${["Limit", "Spent", "Balance"].includes(name) ? "text-right" : ""}`}>{name}</span>)}
      </div>
      <ul aria-label="Budget" className="max-lg:mt-4 max-lg:border-t max-lg:border-line">{used.map(show)}<NewCategory key={month} month={month} /></ul>
      <div className="budget-row border-t-2 border-ink text-base font-bold tabular-nums max-lg:hidden">
        <span className="p-2">Total</span><span className="p-2 text-right">{total.limit !== null && peso(total.limit)}</span><span className="p-2 text-right">{peso(total.spent)}</span>
        <span className="p-2">{!!total.limit && `${Math.round((total.spent / total.limit) * 100)}%`}</span><span className={`p-2 text-right ${total.balance! < 0 ? "text-signal-error" : ""}`}>{total.balance !== null && peso(total.balance)}</span>
      </div>
      {unused.length > 0 && <section aria-label="Not used this month" className="mt-6"><details id="unused" open={!used.length}><summary className="toggle list-item content-center">{unused.length} {unused.length === 1 ? "category" : "categories"} not used this month</summary><p className="px-1 text-sm text-muted">No limit above 0, and nothing spent. Set a limit to bring one back to the table.</p><ul className="mt-2 border-t border-line">{unused.map(show)}</ul></details></section>}
    </>
  );
}
