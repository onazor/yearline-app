"use client";

import { useState } from "react";
import { saveFoodTarget } from "@/app/food/actions";
import { targetText } from "@/lib/food";
import { ErrorText } from "./ErrorText";
import { useSave } from "./useSave";
import { CheckIcon } from "./Icon";

// the target of a habit, a click on it changes the number from this week on
export function FoodTargetForm({ habit, name, rule, unit, amount }: { habit: string; name: string; rule: "at least" | "at most"; unit: "days" | "meals"; amount: number | null }) {
  const [open, setOpen] = useState<boolean>();
  const { error, pending, save } = useSave();
  if (!open) return <button autoFocus={open === false} onClick={() => setOpen(true)} className="flex min-h-11 w-full cursor-pointer items-center rounded-md text-left hover:bg-hover lg:h-full lg:min-h-9 lg:rounded-none lg:px-2 lg:-outline-offset-2"><span className="sr-only">Change target, {name}: </span>{targetText({ rule, unit }, amount)}</button>;
  return (
    // not a form action, because React would clear the field after a mistake
    <form onSubmit={(e) => { e.preventDefault(); const form = new FormData(e.currentTarget); if (!pending) save(() => saveFoodTarget(habit, form), () => setOpen(false)); }} onKeyDown={(e) => { if (e.key === "Escape") setOpen(false); }} className="py-1 lg:px-2">
      <label className="flex items-center gap-2"><span className="shrink-0">{rule}</span><input name="amount" type="number" min={0} max={21} defaultValue={amount ?? ""} autoFocus onFocus={(e) => e.target.select()} aria-label={`Target per week, ${name}, ${unit}`} className="field tabular-nums" /></label>
      <div className="mt-1 flex"><button disabled={pending} className="button button-primary"><CheckIcon />Save</button><button type="button" onClick={() => setOpen(false)} className="text-button">Cancel</button></div>
      <p className="mt-1 text-xs text-muted">From this week on. Leave it empty for no target.</p>
      <ErrorText>{error}</ErrorText>
    </form>
  );
}
