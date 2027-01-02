"use client";

import Link from "next/link";
import { useState } from "react";
import type { Category } from "@/lib/budget";
import type { Expense } from "@/lib/expenses";
import { filterQuery, monthFilter } from "@/lib/filters";
import { formatDate, formatNumber, parsePeso, peso } from "@/lib/format";
import { CategoryTag } from "./CategoryTag";
import { ErrorText } from "./ErrorText";
import { ExpenseForm, type Field } from "./ExpenseForm";
import { moneyKinds, type MoneyKind } from "./money-kinds";
import { useSave } from "./useSave";

const longDate = (date: string | null) => (date ? formatDate(date, { month: "long", day: "numeric", year: "numeric" }) : "No date");

// the table of expenses, or of income. Income has a total for each month, because there is pay only a few times a month.
// canAdd shows the row for a new expense, after the newest one, startNew puts the focus in it, children is the link to more rows, and count and total are for all matching expenses, also the ones behind that link
export function ExpenseTable({ kind = "expense", expenses, categories, newDate, category, newestFirst, canAdd, startNew, count, total, children }: { kind?: MoneyKind; expenses: Expense[]; categories: Category[]; newDate: string; category: string; newestFirst: boolean; canAdd: boolean; startNew: boolean; count: number; total: number; children?: React.ReactNode }) {
  const words = moneyKinds[kind];
  const isIncome = kind === "income";
  const [date, setDate] = useState(newDate);
  const [added, setAdded] = useState<{ count: number; name: string; amount: number; date: string }>();
  const [deleted, setDeleted] = useState<Expense & { category: string }>();
  const { error, pending, save } = useSave();
  // the filters can hide what was just added
  const isShown = added && expenses.some((e) => e.name === added.name && e.date === added.date && e.amount === added.amount);
  const byId = new Map(categories.map((c) => [c.id, c]));

  function handleAdded(form: FormData) {
    setDate(String(form.get("date")));
    setDeleted(undefined);
    setAdded({ count: (added?.count ?? 0) + 1, name: String(form.get("name")).trim(), amount: parsePeso(String(form.get("amount"))), date: String(form.get("date")) });
  }
  const remove = (expense: Expense) => save(() => words.remove(expense.id), () => { setAdded(undefined); setDeleted({ ...expense, category: byId.get(expense.categoryId)!.name }); });
  function undo() {
    const { date, name, amount, category } = deleted!;
    const form = new FormData();
    for (const [key, value] of Object.entries({ date: date ?? "", name, amount: String(amount), category })) form.set(key, value);
    // an own income category is gone when nothing uses it, so it comes back too
    form.set("create", "1");
    save(() => words.save(null, form), () => setDeleted(undefined));
  }

  const countText = `${formatNumber(count)} ${count === 1 ? words.one : words.many}`;
  const newRow = canAdd && (
    <li className="row">
      {/* the row starts again after each expense, with the same date */}
      <ExpenseForm kind={kind} key={added?.count ?? 0} categories={categories} date={date} category={category} focus={added || startNew ? "name" : undefined} onSaved={handleAdded} />
    </li>
  );
  const groupOf = (e: Expense) => (isIncome ? e.date?.slice(0, 7) : e.date);
  const rows = expenses.map((e, i) => {
    // the date shows once for each day, and the total of the day or month is next to its last row. One that goes on behind "Show all" has no total yet
    const startsDay = !i || expenses[i - 1].date !== e.date;
    const starts = !i || groupOf(expenses[i - 1]) !== groupOf(e);
    const ends = !expenses[i + 1] || groupOf(expenses[i + 1]) !== groupOf(e);
    const isWhole = e.date !== null && (groupOf(e) !== groupOf(expenses.at(-1)!) || expenses.length === count);
    const groupTotal = isWhole && (starts || ends) ? expenses.reduce((sum, other) => (groupOf(other) === groupOf(e) ? sum + other.amount : sum), 0) : null;
    return <ExpenseRow key={e.id} kind={kind} startsDay={startsDay} expense={e} categories={categories} category={byId.get(e.categoryId)!} starts={starts} ends={ends} groupTotal={groupTotal} onDelete={() => remove(e)} />;
  });

  return (
    <>
      <div aria-hidden className="expense-row table-head mt-4">
        {["Date", words.column, "Amount", "Category", isIncome ? "Per month" : words.groupTotal].map((name, i) => <span key={name} className={`px-2 py-1 ${i === 2 || i === 4 ? "text-right" : ""}`}>{name}</span>)}
      </div>
      <ul aria-label={words.title} className="max-lg:mt-4">{newestFirst && newRow}{rows}{children && <li className="row">{children}</li>}{!newestFirst && newRow}</ul>
      {count > 0 && (
        <div role="group" aria-label="Total" className="expense-row border-t-2 border-ink py-2.5 text-base font-bold lg:py-0">
          <span className="lg:px-2 lg:py-2">Total<span className="font-normal text-muted lg:hidden">, {countText}</span></span>
          <span className="hidden px-2 py-2 font-normal text-muted lg:block">{countText}</span>
          <span className="text-right tabular-nums lg:px-2 lg:py-2">{peso(total)}</span>
        </div>
      )}
      <div role="status" className="min-h-8 pt-1 text-sm text-muted">
        {added && <>Added {added.name}, {peso(added.amount)}.{!isShown && <> <Link href={`${words.path}?${new URLSearchParams(filterQuery(monthFilter(added.date.slice(0, 7))))}`} className="link">See it in {formatDate(added.date, { month: "long", year: "numeric" })}</Link></>}</>}
        {deleted && <>Deleted {deleted.name}, {peso(deleted.amount)}.{deleted.date && <button onClick={undo} disabled={pending} className="text-button">Undo</button>}</>}
      </div>
      <ErrorText>{error}</ErrorText>
    </>
  );
}

// a click on a cell opens the row for changes, with the focus in that cell
function ExpenseRow({ kind, expense, categories, category, startsDay, starts, ends, groupTotal, onDelete }: { kind: MoneyKind; expense: Expense; categories: Category[]; category: Category; startsDay: boolean; starts: boolean; ends: boolean; groupTotal: number | null; onDelete: () => void }) {
  const [field, setField] = useState<Field>();
  const [focusBack, setFocusBack] = useState(false);
  function close(byKeyboard: boolean) { setFocusBack(byKeyboard); setField(undefined); }

  const isIncome = kind === "income";
  // a stronger line under the last row of a day or month
  const line = ends ? "border-b border-control-border" : "border-b border-line";
  // on a phone, each day or month has its own line with the total
  const heading = starts && <div className="flex items-baseline justify-between gap-3 pt-5 pb-1 text-sm font-semibold lg:hidden"><span>{expense.date ? formatDate(expense.date, isIncome ? { month: "long", year: "numeric" } : { weekday: "short", month: "long", day: "numeric", year: "numeric" }) : "No date"}</span>{groupTotal !== null && <span className="text-muted tabular-nums">{peso(groupTotal)}</span>}</div>;
  if (field) return <li className={line}>{heading}<ExpenseForm kind={kind} expense={expense} categories={categories} date={expense.date ?? ""} category={category.name} focus={field} onSaved={(_, left) => close(!left)} onLeave={close} onDelete={onDelete} /></li>;
  return (
    <li className={line}>
      {heading}
      <div onClick={(e) => setField(((e.target as HTMLElement).closest<HTMLElement>("[data-field]")?.dataset.field ?? "name") as Field)} className="expense-row group cursor-pointer items-center py-1 text-sm hover:bg-sidebar lg:items-stretch lg:py-0">
        <span data-field="date" className={`hidden items-center px-2 lg:flex ${startsDay ? "font-medium" : "text-muted opacity-0 group-hover:opacity-100"}`}>{longDate(expense.date)}</span>
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 lg:contents">
          <button autoFocus={focusBack} aria-label={`Edit ${expense.name}, ${peso(expense.amount)}, ${longDate(expense.date)}`} className="expense-cell min-h-11 cursor-pointer text-left wrap-anywhere max-lg:text-base lg:min-h-9 lg:px-2 lg:py-1.5">{expense.name}</button>
          <span data-field="category" className="expense-cell lg:order-1 lg:px-2 lg:py-1.5"><CategoryTag name={category.name} color={category.color} icon={category.icon} /></span>
          {isIncome && <span aria-hidden className="-mt-1.5 basis-full pb-1.5 text-sm text-muted lg:hidden">{formatDate(expense.date!, { month: "short", day: "numeric" })}</span>}
        </div>
        <span data-field="amount" className="expense-cell flex items-center justify-end tabular-nums max-lg:text-base lg:px-2">{peso(expense.amount)}</span>
        <span className="expense-cell hidden items-center justify-end px-2 font-semibold tabular-nums lg:order-2 lg:flex">{ends && groupTotal !== null && <><span className="sr-only">{moneyKinds[kind].groupTotal} </span>{peso(groupTotal)}</>}</span>
      </div>
    </li>
  );
}
