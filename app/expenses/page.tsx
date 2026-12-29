import { and } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { CategoryTabs } from "@/app/components/CategoryTabs";
import { ExpenseTable } from "@/app/components/ExpenseTable";
import { MonthPicker } from "@/app/components/MonthPicker";
import { NewExpenseButton } from "@/app/components/NewExpenseButton";
import { requireLogin } from "@/lib/auth";
import { budgetRows, budgetTotal, isMonth, roundPeso } from "@/lib/budget";
import { expenses as expenseRows, limits } from "@/lib/expense-schema";
import { findCategories, findExpenses, inCategory, inPeriod, nameHas, spentByMonth, withoutDate } from "@/lib/expenses";
import { expensesDb } from "@/lib/expenses-db";
import { formatDate, formatNumber, peso } from "@/lib/format";
import { today } from "@/lib/progress";

export const metadata: Metadata = { title: "Expenses" };

export default async function ExpensesPage({ searchParams }: PageProps<"/expenses">) {
  await requireLogin();
  const query = await searchParams;
  const now = today();
  // "2027-01" is a month, "2027" is a whole year, and "none" shows expenses without a date
  const asked = String(query.month ?? "");
  const month = isMonth(asked) || /^20\d\d$/.test(asked) || asked === "none" ? asked : now.slice(0, 7);
  const year = Number(month === "none" ? now.slice(0, 4) : month.slice(0, 4));
  const search = String(query.q ?? "").trim();
  const newestFirst = query.sort === "newest";

  const categories = await findCategories();
  const category = categories.find((c) => c.name === query.category);
  const where = and(inCategory(category?.id), search ? nameHas(search) : month === "none" ? withoutDate : month.length === 4 ? inPeriod(`${month}-01-01`, `${month}-12-31`) : inPeriod(`${month}-01`, `${month}-31`));
  const [expenses, totals, allLimits, undated] = await Promise.all([findExpenses(where, newestFirst), spentByMonth(year, category?.id), expensesDb.select().from(limits), expensesDb.$count(expenseRows, withoutDate)]);
  const spent = roundPeso(expenses.reduce((sum, e) => sum + e.amount, 0));

  // the limit is for one month, of all categories or of the chosen one
  const limit = !isMonth(month) || search ? null : budgetTotal(budgetRows(category ? [category] : categories, allLimits, new Map(), month)).limit;
  const left = limit === null ? 0 : roundPeso(limit - spent);

  function link(changes: Record<string, string>) {
    const values = { month, category: category?.name ?? "", sort: newestFirst ? "newest" : "", q: search, ...changes };
    return `/expenses?${new URLSearchParams(Object.entries(values).filter(([, value]) => value))}`;
  }

  const periodName = month === "none" ? "without a date" : `in ${isMonth(month) ? formatDate(`${month}-01`, { month: "long", year: "numeric" }) : month}`;
  // a new expense starts with today, or with the last day in the table when another month is shown
  const lastDate = (newestFirst ? expenses[0] : expenses.at(-1))?.date;
  const newDate = now.startsWith(month) ? now : lastDate ?? `${month.length === 4 ? `${month}-01` : month}-01`;
  const canAdd = !search && month !== "none";

  return (
    <>
      <div className="flex items-center justify-between gap-4"><h1>Expenses</h1>{canAdd && <NewExpenseButton />}</div>
      <MonthPicker month={search ? "" : month === "none" ? String(year) : month} year={year} totals={totals} link={(m) => link({ month: m, q: "" })}>
        <Link href={link({ month: String(year), q: "" })} aria-current={month.length === 4 && month !== "none" && !search ? "page" : undefined} className={`nav-item lg:w-auto ${month === String(year) && !search ? "nav-current" : ""}`}>Whole year</Link>
        {undated > 0 && <Link href={link({ month: "none", q: "" })} aria-current={month === "none" && !search ? "page" : undefined} className={`nav-item lg:w-auto ${month === "none" && !search ? "nav-current" : ""}`}>No date</Link>}
      </MonthPicker>

      <div className="mt-4"><CategoryTabs current={category?.name ?? "All expenses"} tabs={[{ name: "All expenses", href: link({ category: "" }) }, ...categories.map((c) => ({ name: c.name, href: link({ category: c.name }) }))]} /></div>

      <div className="mt-2 mb-1 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line pt-2">
        <p className="min-w-0 text-sm max-sm:basis-full">
          <span className="text-lg font-semibold tabular-nums">{peso(spent)}</span> {search ? <>in all years for “{search}”</> : periodName}, {formatNumber(expenses.length)} {expenses.length === 1 ? "expense" : "expenses"}
          {limit !== null && <span className="block text-muted"><Link href={`/expenses/budget?month=${month}`} className="underline decoration-control-border underline-offset-4 hover:text-ink">{left < 0 ? `${peso(-left)} over the limit of ${peso(limit)}` : `${peso(left)} left of ${peso(limit)}`}</Link></span>}
        </p>
        <Link href={link({ sort: newestFirst ? "" : "newest" })} scroll={false} className="filter sm:ml-auto">Date, {newestFirst ? "newest first" : "oldest first"}<svg aria-hidden viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" className="size-3"><path d={newestFirst ? "M6 2v8M3 7l3 3 3-3" : "M6 10V2M3 5l3-3 3 3"} /></svg></Link>
        <form action="/expenses" role="search" className="flex max-sm:flex-1">
          {category && <input type="hidden" name="category" value={category.name} />}
          {newestFirst && <input type="hidden" name="sort" value="newest" />}
          <input key={search} type="search" name="q" defaultValue={search} placeholder="Search all years" aria-label="Search all expenses" className="field sm:w-48" />
        </form>
        {search && <Link href={link({ q: "" })} className="link">Clear search</Link>}
      </div>

      {!expenses.length && <p className="py-3 text-sm text-muted">{search ? "No expense has this name." : `Nothing ${category ? `for ${category.name} ` : ""}${periodName} yet.${canAdd ? " Add the first one below." : ""}`}</p>}
      <ExpenseTable key={`${month} ${category?.id} ${search}`} expenses={expenses} categories={categories} newDate={newDate} category={category?.name ?? ""} period={search || month === "none" ? "" : month} newestFirst={newestFirst} canAdd={canAdd} />
    </>
  );
}
