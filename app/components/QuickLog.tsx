"use client";

import { useRef, useState } from "react";
import { deleteLog, saveLog } from "@/app/actions";
import { amountText, formatDate } from "@/lib/format";
import type { Log } from "@/lib/goals";
import { ErrorText } from "./ErrorText";
import { LogForm, type LogGoal } from "./LogForm";
import { useSave } from "./useSave";

// newest is the goal's last added log, used to show what was just saved, and left puts +1 first, for the goal page
export function QuickLog({ goal, newest, canLogToday, left }: { goal: LogGoal; newest?: Log; canLogToday: boolean; left?: boolean }) {
  const [form, setForm] = useState<"closed" | "new" | "edit">();
  const [savedId, setSavedId] = useState<number | null>(null);
  const { error, pending, save } = useSave();
  const toggle = useRef<HTMLButtonElement>(null);
  const saved = newest && newest.id === savedId ? newest : null;
  const isOpen = form === "new" || form === "edit";
  const edited = form === "edit" ? saved ?? goal.todayLog : undefined;

  const addOne = () => save(async () => {
    const result = await saveLog(goal.id, null, new FormData());
    if ("error" in result) return result.error;
    setSavedId(result.id);
    // the log is saved already, and what it was can be added now or later
    if (goal.daily || goal.places) setForm("edit");
  });
  const close = () => setForm("closed");
  const undo = () => save(() => deleteLog(savedId!), () => { setSavedId(null); close(); toggle.current?.focus(); });

  const openLabel = !canLogToday ? "Add a log" : goal.todayLog ? "Other day" : "Details";
  // it comes back when the form closes, and then takes the focus
  const openButton = <button ref={toggle} autoFocus={form === "closed"} onClick={() => { setSavedId(null); setForm("new"); }} aria-label={`${openLabel}, ${goal.title}`} className="text-button">{openLabel}</button>;

  return (
    <div className={isOpen ? "basis-full" : left ? "" : "ml-auto sm:min-w-60 lg:max-xl:min-w-0"}>
      {!isOpen && (
        <div className={`flex flex-wrap items-center gap-1 ${left ? "" : "justify-end"}`}>
          {!left && openButton}
          {canLogToday && (goal.unit === "PHP" ? <LogForm goal={goal} amountOnly isMain={left} onSaved={setSavedId} />
            : goal.todayLog ? <button onClick={() => { setSavedId(null); setForm("edit"); }} aria-label={`Edit today, ${goal.title}`} className="button">Edit today</button>
            : <button onClick={addOne} disabled={pending} aria-label={`+1, ${goal.title}`} className={`button min-w-14 ${left ? "button-primary" : ""}`}>+1</button>)}
          {left && openButton}
        </div>
      )}
      <div role="status" className={`text-sm ${left || isOpen ? "" : "text-right"}`}>
        {saved && (!isOpen || goal.daily || goal.places) && <>
          Logged {amountText(saved.amount, goal.unit)} for {formatDate(saved.date)}
          <button onClick={undo} disabled={pending} className="text-button">Undo</button>
          {!isOpen && goal.todayLog?.id !== saved.id && <button onClick={() => setForm("edit")} aria-label={`Edit the new log, ${goal.title}`} className="text-button">Edit</button>}
        </>}
      </div>
      {(form === "new" || edited) && <LogForm key={form} goal={goal} log={edited} noDate={edited?.id === goal.todayLog?.id} onSaved={(id) => { setSavedId(id); close(); }} onCancel={close} />}
      <ErrorText>{error}</ErrorText>
    </div>
  );
}
