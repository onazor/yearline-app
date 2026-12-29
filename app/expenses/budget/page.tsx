import type { Metadata } from "next";
import { BudgetRow, NewCategory } from "@/app/components/BudgetRow";
import { MonthPicker } from "@/app/components/MonthPicker";
import { ProgressBar } from "@/app/components/ProgressBar";
import { requireLogin } from "@/lib/auth";
import { budgetRows, budgetTotal, isMonth } from "@/lib/budget";
import { limits } from "@/lib/expense-schema";
import { findCategories, spentByCategory, spentByMonth } from "@/lib/expenses";
import { expensesDb } from "@/lib/expenses-db";
import { formatDate, peso } from "@/lib/format";
import { today } from "@/lib/progress";

export const metadata: Metadata = { title: "Budget" };

export default async function BudgetPage({ searchParams }: PageProps<"/expenses/budget">) {
  await requireLogin();
  const asked = String((await searchParams).month ?? "");
  const month = isMonth(asked) ? asked : today().slice(0, 7);
  const year = Number(month.slice(0, 4));
  const [categories, allLimits, spent, totals] = await Promise.all([findCategories(), expensesDb.select().from(limits), spentByCategory(month), spentByMonth(year)]);
  const rows = budgetRows(categories, allLimits, spent, month);
  const total = budgetTotal(rows);

  return (
    <>
      <h1>Budget</h1>
      <MonthPicker month={month} year={year} totals={totals} link={(m) => `/expenses/budget?month=${m}`} />

      <h2 className="mt-6">{formatDate(`${month}-01`, { month: "long", year: "numeric" })}</h2>
      <div className="mt-1 max-w-md text-sm">
        <p>{total.balance === null ? `${peso(total.spent)} spent. No limits are set for this month.` : `${peso(total.spent)} spent of ${peso(total.limit!)}, ${total.balance < 0 ? `${peso(-total.balance)} over` : `${peso(total.balance)} left`}`}</p>
        {total.limit !== null && <ProgressBar share={total.limit ? total.spent / total.limit : 0} className="mt-1.5" />}
      </div>

      <div aria-hidden className="budget-row mt-4 border-b border-line text-sm text-muted max-lg:hidden">
        {["Category", "Limit", "Spent this month", "Balance", "Status"].map((name, i) => <span key={name} className={`px-2 py-1.5 ${i > 0 && i < 4 ? "text-right" : ""}`}>{name}</span>)}
      </div>
      <ul aria-label="Budget" className="max-lg:mt-4 max-lg:border-t max-lg:border-line">{rows.map((row) => <BudgetRow key={`${row.category.id} ${month}`} row={row} month={month} />)}</ul>
      <div className="budget-row border-b border-line text-sm font-semibold tabular-nums max-lg:hidden">
        {["Total", total.limit === null ? "" : peso(total.limit), peso(total.spent), total.balance === null ? "" : peso(total.balance)].map((value, i) => <span key={i} className={`px-2 py-2 ${i ? "text-right" : ""}`}>{value}</span>)}
      </div>
      <NewCategory key={month} month={month} />
    </>
  );
}
