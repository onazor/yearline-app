"use client";

import { useRef, useState } from "react";
import { deleteLog, saveLog } from "@/app/actions";
import { amountText, formatDate } from "@/lib/format";
import type { Log } from "@/lib/goals";
import { ErrorText } from "./ErrorText";
import { LogForm, type LogGoal } from "./LogForm";
import { useSave } from "./useSave";

// newest is the goal's last added log, used to show what was just saved
export function QuickLog({ goal, newest, canLogToday }: { goal: LogGoal; newest?: Log; canLogToday: boolean }) {
  const [form, setForm] = useState<"closed" | "new" | "edit">("closed");
  const [savedId, setSavedId] = useState<number | null>(null);
  const { error, pending, save } = useSave();
  const toggle = useRef<HTMLButtonElement>(null);
  const saved = newest && newest.id === savedId ? newest : null;

  const addOne = () => save(async () => {
    const result = await saveLog(goal.id, null, new FormData());
    if ("error" in result) return result.error;
    setSavedId(result.id);
    // the day is saved already, and what it was can be added now or later
    if (goal.daily) setForm("edit");
  });
  const close = () => { setForm("closed"); toggle.current?.focus(); };
  const undo = () => save(() => deleteLog(savedId!), () => { setSavedId(null); close(); });
  const isOpen = form !== "closed";
  const openLabel = isOpen ? "Close" : !canLogToday ? "Add a log" : goal.todayLog ? "Other day" : "Details";
  const edited = form === "edit" ? saved ?? goal.todayLog : undefined;

  return (
    <div className={isOpen ? "basis-full" : "ml-auto sm:min-w-60"}>
      <div className="flex items-center justify-end gap-1">
        <button ref={toggle} onClick={() => (isOpen ? close() : setForm("new"))} aria-expanded={isOpen} aria-label={`${openLabel}, ${goal.title}`} className="text-button">{openLabel}</button>
        {!isOpen && canLogToday && (goal.unit === "PHP" ? <LogForm goal={goal} amountOnly onSaved={setSavedId} /> : goal.todayLog ? <button onClick={() => { setSavedId(null); setForm("edit"); }} aria-label={`Edit today, ${goal.title}`} className="button">Edit today</button>
          : <button onClick={addOne} disabled={pending} aria-label={`+1, ${goal.title}`} className={"button min-w-14"}>+1</button>)}
      </div>
      <div role="status" className="text-right text-sm">
        {saved && (!isOpen || goal.daily) && <>
          Logged {amountText(saved.amount, goal.unit)} for {formatDate(saved.date)}
          <button onClick={undo} disabled={pending} className="text-button">Undo</button>
          {!isOpen && !(goal.todayLog?.id === saved.id) && <button onClick={() => setForm("edit")} aria-label={`Edit the new log, ${goal.title}`} className="text-button">Edit</button>}
        </>}
      </div>
      {(form === "new" || edited) && <LogForm key={form} goal={goal} log={edited} onSaved={(id) => { setSavedId(id); close(); }} onCancel={close} />}
      <ErrorText>{error}</ErrorText>
    </div>
  );
}
