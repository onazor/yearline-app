"use client";

import Link from "next/link";
import { useState } from "react";
import { deleteCategory, saveCategory } from "@/app/expenses/actions";
import type { budgetRows } from "@/lib/budget";
import { filterQuery, monthFilter } from "@/lib/filters";
import { formatDate, peso } from "@/lib/format";
import { CategorySquare } from "./CategoryTag";
import { ErrorText } from "./ErrorText";
import { IconPicker } from "./IconPicker";
import { LimitBar } from "./SpendingSummary";
import { StatusTag } from "./StatusTag";
import { useSave } from "./useSave";

type Row = ReturnType<typeof budgetRows>[number];
const monthName = (month: string) => formatDate(`${month}-01`, { month: "long", year: "numeric" });

// a click on the icon or the limit opens the row for changes. The next limit shows only while it is still to come
export function BudgetRow({ row, month, thisMonth }: { row: Row; month: string; thisMonth: string }) {
  const [editing, setEditing] = useState<"icon" | "limit" | "closed">();
  const { category, limit, next, spent, balance, status } = row;
  const nextText = next && next.month > thisMonth ? `${peso(next.amount)} from ${formatDate(`${next.month}-01`, { month: "short", year: "numeric" })}` : "";
  if (editing === "icon" || editing === "limit") return <li className="row"><CategoryForm row={row} month={month} choosesIcon={editing === "icon"} onClose={() => setEditing("closed")} /></li>;
  return (
    <li className="budget-row row gap-x-3 py-1.5 text-sm hover:bg-sidebar lg:gap-x-0 lg:py-0">
      <div className="flex items-center">
        <button onClick={() => setEditing("icon")} aria-label={`Change icon, ${category.name}`} title="Change icon" className="-ml-2 flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-md hover:bg-hover lg:ml-0.5 lg:size-10"><CategorySquare color={category.color} icon={category.icon} /></button>
        <Link href={`/expenses?${new URLSearchParams([["category", category.name], ...filterQuery(monthFilter(month))])}`} aria-label={`${category.name}, see its expenses`} className="flex min-h-11 flex-1 items-center text-base font-semibold lg:min-h-11">{category.name}</Link>
      </div>
      <button autoFocus={editing === "closed"} onClick={() => setEditing("limit")} aria-label={`${limit === null ? `Set a limit, ${category.name}` : `Change ${category.name}, Limit ${peso(limit)}`} ${nextText}`.trim()} className="min-h-11 cursor-pointer rounded-md px-2 text-right tabular-nums hover:bg-hover">
        {limit === null ? <span className="text-muted">Set a limit</span> : <><span className="mr-1 text-muted lg:hidden">Limit</span>{peso(limit)}</>}
        {nextText && <span className="block pb-1 text-xs text-muted">{nextText}</span>}
      </button>
      <span className="self-center tabular-nums lg:px-2 lg:text-right">{peso(spent)}<span className="lg:sr-only"> spent</span></span>
      <div className="self-center max-lg:order-1 max-lg:col-span-2 max-lg:pt-1.5 max-lg:pb-1 lg:px-2">{limit !== null && limit + spent > 0 && <div className="flex items-center gap-2.5"><LimitBar spent={spent} limit={limit} className="h-2 flex-1" /><span className="w-10 text-right text-xs text-muted tabular-nums">{limit > 0 && `${Math.round((spent / limit) * 100)}%`}</span></div>}</div>
      <span className={`hidden self-center px-2 text-right tabular-nums lg:block ${balance !== null && balance < 0 ? "font-semibold text-signal-error" : ""}`}>{balance === null ? "" : peso(balance)}</span>
      <div className="flex items-center justify-end gap-2 lg:justify-start lg:px-2">{balance !== null && <span className={`tabular-nums lg:hidden ${balance < 0 ? "text-signal-error" : "text-muted"}`}>{balance < 0 ? `${peso(-balance)} over` : `${peso(balance)} left`}</span>}<span className={balance !== null ? "max-lg:sr-only" : ""}><StatusTag status={status} /></span></div>
    </li>
  );
}

export function NewCategory({ month }: { month: string }) {
  const [open, setOpen] = useState<boolean>();
  if (open) return <CategoryForm month={month} onClose={() => setOpen(false)} />;
  return <button autoFocus={open === false} onClick={() => setOpen(true)} aria-expanded={false} className="text-button mt-1">Add a category</button>;
}

function CategoryForm({ row, month, choosesIcon, onClose }: { row?: Row; month: string; choosesIcon?: boolean; onClose: () => void }) {
  const { error, pending, save } = useSave();
  const name = row?.category.name;
  return (
    <form action={(form) => save(() => saveCategory(row?.category.id ?? null, month, form), onClose)} onKeyDown={(e) => { if (e.key === "Escape") onClose(); }} className="py-3">
      <div className="flex flex-wrap items-end gap-2">
        <IconPicker value={row?.category.icon ?? "Label"} startsOpen={choosesIcon} />
        <label className="label max-sm:flex-1">Category<input name="name" required defaultValue={name} autoFocus={!row} autoComplete="off" className="field mt-1 block text-ink sm:w-56" /></label>
        <label className="label max-sm:basis-full">Limit per month<input name="limit" defaultValue={row?.limit ?? ""} autoFocus={!!row && !choosesIcon} onFocus={(e) => e.target.select()} inputMode="decimal" autoComplete="off" className="field mt-1 block text-ink sm:w-40" /></label>
        <button disabled={pending} className="button button-primary">Save</button>
        <button type="button" onClick={onClose} className="text-button">Cancel</button>
        {row && <button type="button" onClick={() => save(() => deleteCategory(row.category.id), onClose)} disabled={pending} aria-label={`Delete ${name}`} className="text-button sm:ml-auto">Delete</button>}
      </div>
      <p className="mt-2 text-sm text-muted">The limit applies from {monthName(month)}{row?.next ? ` until the change in ${monthName(row.next.month)}` : " until you change it"}. Earlier months stay the same.</p>
      <ErrorText>{error}</ErrorText>
    </form>
  );
}
