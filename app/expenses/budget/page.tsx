import type { Metadata } from "next";
import Link from "next/link";
import { BudgetRow, NewCategory } from "@/app/components/BudgetRow";
import { ProgressBar } from "@/app/components/ProgressBar";
import { requireLogin } from "@/lib/auth";
import { budgetRows, budgetTotal, isMonth } from "@/lib/budget";
import { limits } from "@/lib/expense-schema";
import { findCategories, spentByCategory } from "@/lib/expenses";
import { expensesDb } from "@/lib/expenses-db";
import { formatDate, peso } from "@/lib/format";
import { addDays, today } from "@/lib/progress";

export const metadata: Metadata = { title: "Budget" };

export default async function BudgetPage({ searchParams }: PageProps<"/expenses/budget">) {
  await requireLogin();
  const asked = String((await searchParams).month ?? "");
  const thisMonth = today().slice(0, 7);
  const month = isMonth(asked) ? asked : thisMonth;
  const [categories, allLimits, spent] = await Promise.all([findCategories(), expensesDb.select().from(limits), spentByCategory(month)]);
  const rows = budgetRows(categories, allLimits, spent, month);
  const total = budgetTotal(rows);

  const arrow = (to: string, name: string, path: string) => <Link href={`/expenses/budget?month=${to}`} aria-label={name} className="flex size-11 items-center justify-center rounded-md hover:bg-hover lg:size-8"><svg aria-hidden viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" className="size-3"><path d={path} /></svg></Link>;

  return (
    <>
      <h1>Budget</h1>
      <div className="mt-4 -ml-2 flex flex-wrap items-center gap-x-1">
        {arrow(addDays(`${month}-01`, -1).slice(0, 7), "Month before", "M7.5 3l-3 3 3 3")}
        <h2 className="min-w-38 text-center">{formatDate(`${month}-01`, { month: "long", year: "numeric" })}</h2>
        {arrow(addDays(`${month}-28`, 4).slice(0, 7), "Month after", "M4.5 3l3 3-3 3")}
        {month !== thisMonth && <Link href="/expenses/budget" className="link ml-2">This month</Link>}
      </div>
      <div className="mt-1 max-w-md text-sm">
        <p>{total.balance === null ? `${peso(total.spent)} spent. No limits are set for this month.` : `${peso(total.spent)} spent of ${peso(total.limit!)}, ${total.balance < 0 ? `${peso(-total.balance)} over` : `${peso(total.balance)} left`}`}</p>
        {total.limit !== null && <ProgressBar share={total.limit ? total.spent / total.limit : 0} className="mt-1.5" />}
      </div>

      <div aria-hidden className="budget-row mt-4 border-b border-line text-sm text-muted max-lg:hidden">
        {["Category", "Limit", "Spent this month", "Balance", "Status"].map((name, i) => <span key={name} className={`px-2 py-1.5 ${i > 0 && i < 4 ? "text-right" : ""}`}>{name}</span>)}
      </div>
      <ul aria-label="Budget" className="max-lg:mt-4 max-lg:border-t max-lg:border-line">{rows.map((row) => <BudgetRow key={`${row.category.id} ${month}`} row={row} month={month} thisMonth={thisMonth} />)}</ul>
      <div className="budget-row border-b border-line text-sm font-semibold tabular-nums max-lg:hidden">
        {["Total", total.limit === null ? "" : peso(total.limit), peso(total.spent), total.balance === null ? "" : peso(total.balance)].map((value, i) => <span key={i} className={`px-2 py-2 ${i ? "text-right" : ""}`}>{value}</span>)}
      </div>
      <NewCategory key={month} month={month} />
    </>
  );
}
