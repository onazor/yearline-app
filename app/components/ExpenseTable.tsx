"use client";

import Link from "next/link";
import { useState } from "react";
import { deleteExpense, saveExpense } from "@/app/expenses/actions";
import type { Category } from "@/lib/budget";
import type { Expense } from "@/lib/expenses";
import { filterQuery, monthFilter } from "@/lib/filters";
import { formatDate, formatNumber, parsePeso, peso } from "@/lib/format";
import { CategoryTag } from "./CategoryTag";
import { ErrorText } from "./ErrorText";
import { ExpenseForm, type Field } from "./ExpenseForm";
import { useSave } from "./useSave";

const longDate = (date: string | null) => (date ? formatDate(date, { month: "long", day: "numeric", year: "numeric" }) : "No date");

// canAdd shows the row for a new expense, after the newest one, children is the link to more rows, and count and total are for all matching expenses, also the ones behind that link
export function ExpenseTable({ expenses, categories, newDate, category, newestFirst, canAdd, count, total, children }: { expenses: Expense[]; categories: Category[]; newDate: string; category: string; newestFirst: boolean; canAdd: boolean; count: number; total: number; children?: React.ReactNode }) {
  const [date, setDate] = useState(newDate);
  const [added, setAdded] = useState<{ count: number; name: string; amount: number; date: string }>();
  const [deleted, setDeleted] = useState<Expense>();
  const { error, pending, save } = useSave();
  // the filters can hide what was just added
  const isShown = added && expenses.some((e) => e.name === added.name && e.date === added.date && e.amount === added.amount);
  const byId = new Map(categories.map((c) => [c.id, c]));

  function handleAdded(form: FormData) {
    setDate(String(form.get("date")));
    setDeleted(undefined);
    setAdded({ count: (added?.count ?? 0) + 1, name: String(form.get("name")).trim(), amount: parsePeso(String(form.get("amount"))), date: String(form.get("date")) });
  }
  const remove = (expense: Expense) => save(() => deleteExpense(expense.id), () => { setAdded(undefined); setDeleted(expense); });
  function undo() {
    const { date, name, amount, categoryId } = deleted!;
    const form = new FormData();
    for (const [key, value] of Object.entries({ date: date ?? "", name, amount: String(amount), category: byId.get(categoryId)!.name })) form.set(key, value);
    save(() => saveExpense(null, form), () => setDeleted(undefined));
  }

  const countText = `${formatNumber(count)} ${count === 1 ? "expense" : "expenses"}`;
  const newRow = canAdd && (
    <li className="row">
      {/* the row starts again after each expense, with the same date */}
      <ExpenseForm key={added?.count ?? 0} categories={categories} date={date} category={category} focus={added ? "name" : undefined} onSaved={handleAdded} />
    </li>
  );
  const rows = expenses.map((e) => <ExpenseRow key={e.id} expense={e} categories={categories} category={byId.get(e.categoryId)!} onDelete={() => remove(e)} />);

  return (
    <>
      <div aria-hidden className="expense-row border-b border-line text-sm text-muted max-lg:hidden">
        {["Date", "Expense", "Amount", "Category"].map((name) => <span key={name} className={`px-2 py-1.5 ${name === "Amount" ? "text-right" : ""}`}>{name}</span>)}
      </div>
      <ul aria-label="Expenses" className="max-lg:border-t max-lg:border-line">{newestFirst && newRow}{rows}{children && <li className="row">{children}</li>}{!newestFirst && newRow}</ul>
      {count > 0 && (
        <div role="group" aria-label="Total" className="expense-row border-b border-line py-2.5 text-sm font-semibold max-lg:text-base lg:py-0">
          <span className="lg:px-2 lg:py-2">Total<span className="font-normal text-muted lg:hidden">, {countText}</span></span>
          <span className="hidden px-2 py-2 font-normal text-muted lg:block">{countText}</span>
          <span className="text-right tabular-nums lg:px-2 lg:py-2">{peso(total)}</span>
        </div>
      )}
      <div role="status" className="min-h-8 pt-1 text-sm text-muted">
        {added && <>Added {added.name}, {peso(added.amount)}.{!isShown && <> <Link href={`/expenses?${new URLSearchParams(filterQuery(monthFilter(added.date.slice(0, 7))))}`} className="link">See it in {formatDate(added.date, { month: "long", year: "numeric" })}</Link></>}</>}
        {deleted && <>Deleted {deleted.name}, {peso(deleted.amount)}.{deleted.date && <button onClick={undo} disabled={pending} className="text-button">Undo</button>}</>}
      </div>
      <ErrorText>{error}</ErrorText>
    </>
  );
}

// a click on a cell opens the row for changes, with the focus in that cell
function ExpenseRow({ expense, categories, category, onDelete }: { expense: Expense; categories: Category[]; category: Category; onDelete: () => void }) {
  const [field, setField] = useState<Field>();
  const [focusBack, setFocusBack] = useState(false);
  function close(byKeyboard: boolean) { setFocusBack(byKeyboard); setField(undefined); }

  if (field) return <li className="row"><ExpenseForm expense={expense} categories={categories} date={expense.date ?? ""} category={category.name} focus={field} onSaved={(_, left) => close(!left)} onLeave={close} onDelete={onDelete} /></li>;
  return (
    <li onClick={(e) => setField(((e.target as HTMLElement).closest<HTMLElement>("[data-field]")?.dataset.field ?? "name") as Field)} className="expense-row row cursor-pointer py-1.5 text-sm hover:bg-sidebar lg:py-0">
      <span data-field="date" className="order-3 text-muted lg:order-none lg:flex lg:items-center lg:px-2 lg:text-ink">{longDate(expense.date)}</span>
      <button autoFocus={focusBack} aria-label={`Edit ${expense.name}, ${peso(expense.amount)}, ${longDate(expense.date)}`} className="expense-cell order-1 min-h-11 cursor-pointer text-left wrap-anywhere max-lg:text-base lg:order-none lg:min-h-0 lg:px-2 lg:py-1.5">{expense.name}</button>
      <span data-field="amount" className="expense-cell order-2 flex items-center justify-end tabular-nums max-lg:text-base lg:order-none lg:px-2">{peso(expense.amount)}</span>
      <span data-field="category" className="expense-cell order-4 text-right lg:order-none lg:px-2 lg:py-1.5 lg:text-left"><CategoryTag name={category.name} color={category.color} /></span>
    </li>
  );
}
