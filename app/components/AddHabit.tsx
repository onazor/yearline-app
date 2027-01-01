"use client";

import { useState } from "react";
import { addHabit } from "@/app/food/actions";
import { isHidden, itemGroups } from "@/lib/food";
import { ErrorText } from "./ErrorText";
import { Icon, PlusIcon } from "./Icon";
import { useSave } from "./useSave";

// the last row of a group, which opens a form for a new habit in this group
export function AddHabit({ isFocus, hidden }: { isFocus: boolean; hidden: string[] }) {
  const [open, setOpen] = useState<boolean>();
  const [item, setItem] = useState("");
  const [unit, setUnit] = useState("days");
  const { error, pending, save } = useSave();
  const place = isFocus ? "Focus" : "Other habits";
  function close() { setOpen(false); setItem(""); setUnit("days"); }

  // open is false only after closing, so the focus goes back to the button then
  if (!open) return <button id={isFocus ? undefined : "add-habit"} onClick={() => setOpen(true)} autoFocus={open === false} aria-label={`Add a habit to ${place}`} className="text-button my-0.5 inline-flex items-center gap-2 [--icon:currentColor]"><Icon path="M12 5v14M5 12h14" className="size-4" />Add a habit</button>;

  return (
    <form onSubmit={(e) => { e.preventDefault(); const form = new FormData(e.currentTarget); if (!pending) save(() => addHabit(isFocus, form), close); }} onKeyDown={(e) => { if (e.key === "Escape") close(); }} aria-label={`New habit in ${place}`} className="bg-sidebar p-3 text-sm">
      <div className="flex flex-wrap items-end gap-3">
        <label className="label basis-44 max-sm:flex-1">What to count
          <select name="item" required autoFocus value={item} onChange={(e) => setItem(e.target.value)} className="field mt-1 text-ink">
            <option value="" disabled>Choose</option>
            {Object.entries(itemGroups).map(([group, names]) => <optgroup key={group} label={group}>{names.filter((name) => !isHidden(name, hidden)).map((name) => <option key={name}>{name}</option>)}</optgroup>)}
          </select>
        </label>
        <fieldset className="max-sm:basis-full">
          <legend className="label">Target per week</legend>
          <div className="mt-1 flex gap-2">
            {/* food to limit starts with "at most" */}
            <select key={item} name="rule" defaultValue={itemGroups.Limit.includes(item) ? "at most" : "at least"} aria-label="At least or at most" className="field min-w-0 flex-1 sm:w-28 sm:flex-none"><option>at least</option><option>at most</option></select>
            <input name="amount" type="number" required min={0} max={unit === "days" ? 7 : 21} aria-label="Number" className="field w-16 shrink-0 tabular-nums" />
            <select name="unit" value={unit} onChange={(e) => setUnit(e.target.value)} aria-label="Days or main meals" className="field min-w-0 flex-1 sm:w-32 sm:flex-none"><option value="days">days</option><option value="meals">main meals</option></select>
          </div>
        </fieldset>
        <label className="label flex-1 basis-44">Name, optional<input name="name" maxLength={40} placeholder={item} autoComplete="off" className="field mt-1 text-ink" /></label>
        <div className="flex gap-1"><button disabled={pending} className="button button-primary"><PlusIcon />Add</button><button type="button" onClick={close} className="text-button">Cancel</button></div>
      </div>
      {unit === "meals" && <p className="mt-2 text-xs text-muted">Main meals are breakfast, lunch, and dinner. Choose days to also count all other meals.</p>}
      <ErrorText>{error}</ErrorText>
    </form>
  );
}
