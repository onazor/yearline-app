"use client";

import { useState } from "react";
import { savePlan } from "@/app/food/actions";
import { ErrorText } from "./ErrorText";
import { useSave } from "./useSave";

// one field of the meal plan, it is saved when it is left
export function PlanCell({ weekday, meal, dish, label, rows = 2 }: { weekday: number; meal: string; dish: string; label: string; rows?: number }) {
  const [saved, setSaved] = useState(dish);
  const { error, pending, save } = useSave();
  function leave(event: React.FocusEvent<HTMLTextAreaElement>) {
    const text = event.target.value.trim();
    if (text !== saved.trim()) save(() => savePlan(weekday, meal, text), () => setSaved(text));
  }
  return (
    <div className={weekday ? "h-full max-lg:grid max-lg:grid-cols-[5rem_1fr] max-lg:items-center max-lg:gap-2" : ""}>
      {weekday > 0 && <span aria-hidden className="text-sm text-muted lg:hidden">{meal}</span>}
      {/* a new line is only for the shopping list, and Enter leaves the other fields */}
      <textarea defaultValue={dish} rows={rows} onBlur={leave} onKeyDown={(e) => { if (weekday && e.key === "Enter") { e.preventDefault(); e.currentTarget.blur(); } }} aria-label={label} className={`field field-sizing-content resize-none py-2 leading-snug ${weekday ? "cell-field min-h-11 lg:min-h-14" : "mt-3 min-h-40"} ${pending ? "opacity-60" : ""}`} />
      <ErrorText>{error}</ErrorText>
    </div>
  );
}
