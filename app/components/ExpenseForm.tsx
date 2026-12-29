"use client";

import { useEffect, useRef, useState } from "react";
import { saveExpense } from "@/app/expenses/actions";
import type { Category } from "@/lib/budget";
import type { Expense } from "@/lib/expenses";
import { CategoryPicker } from "./CategoryPicker";
import { formatDate } from "@/lib/format";
import { ErrorText } from "./ErrorText";
import { useSave } from "./useSave";

export type Field = "date" | "name" | "amount" | "category";

// one row of the table as a form, for a new expense or for changing one. On a laptop, the fields look like the cells above them. Leaving a changed row saves it, as in Notion
export function ExpenseForm({ expense, categories, date, category, focus, onSaved, onLeave, onDelete }: { expense?: Expense; categories: Category[]; date: string; category: string; focus?: Field; onSaved: (form: FormData, left: boolean) => void; onLeave?: (byKeyboard: boolean) => void; onDelete?: () => void }) {
  const form = useRef<HTMLFormElement>(null);
  const first = useRef("");
  const left = useRef(false);
  const [day, setDay] = useState(date);
  const { error, pending, save } = useSave();
  const text = () => JSON.stringify([...new FormData(form.current!)]);
  useEffect(() => { first.current = text(); }, []);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (pending) return;
    const data = new FormData(form.current!);
    const byLeaving = left.current;
    left.current = false;
    save(() => saveExpense(expense?.id ?? null, data), () => onSaved(data, byLeaving));
  }

  function leave() {
    if (!onLeave || pending || !form.current) return;
    if (text() === first.current) return onLeave(false);
    left.current = true;
    form.current.requestSubmit();
  }
  useEffect(() => {
    if (!onLeave) return;
    const handlePress = (event: PointerEvent) => { if (!form.current?.contains(event.target as Node)) leave(); };
    window.addEventListener("pointerdown", handlePress);
    return () => window.removeEventListener("pointerdown", handlePress);
  });

  const name = expense?.name ?? "new expense";
  return (
    <form ref={form} onSubmit={submit} onKeyDown={(e) => { if (e.key === "Escape") onLeave?.(true); }} onBlur={(e) => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) leave(); }} className="expense-row group/form relative -mx-2 gap-2 bg-sidebar px-2 py-2 lg:mx-0 lg:gap-0 lg:p-0">
      <div className="relative order-3 lg:order-none">
        <input type="date" name="date" required value={day} onChange={(e) => setDay(e.target.value)} autoFocus={focus === "date"} min="2000-01-01" max="2099-12-31" aria-label={`Date, ${name}`} className={`peer field cell-field ${day ? "lg:opacity-0 lg:focus:opacity-100" : ""}`} />
        {/* the date is written as in the other rows, until the field has the focus */}
        {day && <span aria-hidden className="pointer-events-none absolute inset-0 flex items-center px-2 text-sm font-medium peer-focus:hidden max-lg:hidden">{formatDate(day, { month: "long", day: "numeric", year: "numeric" })}</span>}
      </div>
      <div className="expense-cell order-1 max-lg:col-span-2 lg:order-none"><input id={expense ? undefined : "new-expense"} name="name" required defaultValue={expense?.name} autoFocus={focus === "name"} placeholder={expense ? "Expense" : "Add an expense"} aria-label={`Expense, ${name}`} autoComplete="off" className="field cell-field" /></div>
      <div className="expense-cell relative order-2 lg:order-none"><span aria-hidden className="pointer-events-none absolute inset-y-0 left-2.5 z-1 flex items-center text-sm text-muted lg:left-2">₱</span><input name="amount" required defaultValue={expense?.amount} autoFocus={focus === "amount"} inputMode="decimal" placeholder="Amount" aria-label={`Amount in pesos, ${name}`} autoComplete="off" className="field cell-field pl-7 tabular-nums lg:pl-6 lg:text-right" /></div>
      <div className="expense-cell order-4 max-lg:col-span-2 lg:order-none"><CategoryPicker categories={categories} value={category} autoFocus={focus === "category"} label={`Category, ${name}`} /></div>
      <div className="expense-cell order-5 flex items-center gap-1 max-lg:col-span-2 lg:order-none lg:justify-end lg:px-1">
        <button disabled={pending} className={`button button-primary max-lg:flex-1 ${expense ? "lg:sr-only lg:focus:not-sr-only" : "lg:invisible lg:group-has-[[name=name]:not(:placeholder-shown)]/form:visible"}`}>{expense ? "Save" : "Add"}</button>
        {onLeave && <button type="button" onClick={() => onLeave(true)} className="text-button lg:hidden">Cancel</button>}
        {onDelete && <button type="button" onClick={onDelete} disabled={pending} aria-label={`Delete ${name}`} className="text-button">Delete</button>}
      </div>
      {error && <div className="order-6 col-span-full lg:order-none lg:px-2 lg:pb-2"><ErrorText>{error}</ErrorText></div>}
    </form>
  );
}
