"use client";

import Link from "next/link";
import { useState } from "react";
import { deleteCategory, saveCategory } from "@/app/expenses/actions";
import type { budgetRows } from "@/lib/budget";
import { filterQuery, monthFilter } from "@/lib/filters";
import { formatDate, peso } from "@/lib/format";
import { ExpenseCategoryIcon } from "./CategoryTag";
import { ErrorText } from "./ErrorText";
import { ProgressBar } from "./ProgressBar";
import { StatusTag } from "./StatusTag";
import { useSave } from "./useSave";

type Row = ReturnType<typeof budgetRows>[number];
const monthName = (month: string) => formatDate(`${month}-01`, { month: "long", year: "numeric" });

// a click on the limit opens the row for changes. The next limit shows only while it is still to come
export function BudgetRow({ row, month, thisMonth }: { row: Row; month: string; thisMonth: string }) {
  const [editing, setEditing] = useState<boolean>();
  const { category, limit, next, spent, balance, status } = row;
  const nextText = next && next.month > thisMonth ? `${peso(next.amount)} from ${formatDate(`${next.month}-01`, { month: "short", year: "numeric" })}` : "";
  if (editing) return <li className="row"><CategoryForm row={row} month={month} onClose={() => setEditing(false)} /></li>;
  return (
    <li className="budget-row row gap-x-3 py-1.5 text-sm hover:bg-sidebar lg:gap-x-0 lg:py-0">
      <Link href={`/expenses?${new URLSearchParams([["category", category.name], ...filterQuery(monthFilter(month))])}`} aria-label={`${category.name}, see its expenses`} className="flex min-h-11 items-center gap-2 font-medium lg:min-h-9 lg:px-2"><ExpenseCategoryIcon name={category.name} />{category.name}</Link>
      <button autoFocus={editing === false} onClick={() => setEditing(true)} aria-label={`${limit === null ? `Set a limit, ${category.name}` : `Change ${category.name}, Limit ${peso(limit)}`} ${nextText}`.trim()} className="min-h-11 cursor-pointer rounded-md px-2 text-right tabular-nums hover:bg-hover lg:min-h-9">
        {limit === null ? <span className="text-muted">Set a limit</span> : <><span className="mr-1 text-muted lg:hidden">Limit</span>{peso(limit)}</>}
        {nextText && <span className="block pb-1 text-xs text-muted">{nextText}</span>}
      </button>
      <div className="tabular-nums lg:px-2 lg:py-2 lg:text-right">{peso(spent)}<span className="lg:sr-only"> spent</span>{!!limit && spent > 0 && <ProgressBar share={spent / limit} className="mt-0.5 max-lg:max-w-32 lg:-mb-1.5" />}</div>
      <span className={`hidden px-2 py-2 text-right tabular-nums lg:block ${balance !== null && balance < 0 ? "font-semibold" : ""}`}>{balance === null ? "" : peso(balance)}</span>
      <div className="text-right lg:px-2 lg:py-1.5 lg:text-left"><StatusTag status={status} />{balance !== null && <span className="block pt-0.5 text-muted tabular-nums lg:hidden">{balance < 0 ? `${peso(-balance)} over` : `${peso(balance)} left`}</span>}</div>
    </li>
  );
}

export function NewCategory({ month }: { month: string }) {
  const [open, setOpen] = useState<boolean>();
  if (open) return <CategoryForm month={month} onClose={() => setOpen(false)} />;
  return <button autoFocus={open === false} onClick={() => setOpen(true)} aria-expanded={false} className="text-button mt-1">Add a category</button>;
}

function CategoryForm({ row, month, onClose }: { row?: Row; month: string; onClose: () => void }) {
  const { error, pending, save } = useSave();
  const name = row?.category.name;
  return (
    <form action={(form) => save(() => saveCategory(row?.category.id ?? null, month, form), onClose)} onKeyDown={(e) => { if (e.key === "Escape") onClose(); }} className="py-3">
      <div className="flex flex-wrap items-end gap-2">
        <label className="label max-sm:basis-full">Category<input name="name" required defaultValue={name} autoFocus={!row} autoComplete="off" className="field mt-1 block text-ink sm:w-56" /></label>
        <label className="label max-sm:basis-full">Limit per month<input name="limit" defaultValue={row?.limit ?? ""} autoFocus={!!row} onFocus={(e) => e.target.select()} inputMode="decimal" autoComplete="off" className="field mt-1 block text-ink sm:w-40" /></label>
        <button disabled={pending} className="button button-primary">Save</button>
        <button type="button" onClick={onClose} className="text-button">Cancel</button>
        {row && <button type="button" onClick={() => save(() => deleteCategory(row.category.id), onClose)} disabled={pending} aria-label={`Delete ${name}`} className="text-button sm:ml-auto">Delete</button>}
      </div>
      <p className="mt-2 text-sm text-muted">The limit applies from {monthName(month)}{row?.next ? ` until the change in ${monthName(row.next.month)}` : " until you change it"}. Earlier months stay the same.</p>
      <ErrorText>{error}</ErrorText>
    </form>
  );
}
