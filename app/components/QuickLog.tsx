"use client";

import { useRef, useState } from "react";
import { deleteLog, saveLog } from "@/app/actions";
import { amountText, formatDate } from "@/lib/format";
import type { Log } from "@/lib/goals";
import { ErrorText } from "./ErrorText";
import { LogForm, type LogGoal } from "./LogForm";
import { useSave } from "./useSave";

// newest is the goal's last added log, used to show what was just saved, and met makes the +1 button quieter
export function QuickLog({ goal, newest, canLogToday, met }: { goal: LogGoal; newest?: Log; canLogToday: boolean; met?: boolean }) {
  const [form, setForm] = useState<"closed" | "new" | "edit">("closed");
  const [savedId, setSavedId] = useState<number | null>(null);
  const { error, pending, save } = useSave();
  const toggle = useRef<HTMLButtonElement>(null);
  const saved = newest && newest.id === savedId ? newest : null;

  const addOne = () => save(async () => {
    const result = await saveLog(goal.id, null, new FormData());
    if ("error" in result) return result.error;
    setSavedId(result.id);
  });
  const undo = () => save(() => deleteLog(savedId!), () => { setSavedId(null); toggle.current?.focus(); });
  const close = () => { setForm("closed"); toggle.current?.focus(); };
  const isOpen = form !== "closed";

  return (
    <div className={isOpen ? "basis-full" : "ml-auto"}>
      <div className="flex items-center justify-end gap-1">
        <button ref={toggle} onClick={() => (isOpen ? close() : setForm("new"))} aria-expanded={isOpen} aria-label={`${isOpen ? "Close" : canLogToday ? "Details" : "Add a log"}, ${goal.title}`} className="text-button">{isOpen ? "Close" : canLogToday ? "Details" : "Add a log"}</button>
        {!isOpen && canLogToday && (goal.unit === "PHP" ? <LogForm goal={goal} amountOnly onSaved={setSavedId} /> : <button onClick={addOne} disabled={pending} aria-label={`+1, ${goal.title}`} className={`button size-12 rounded-full px-0 text-base font-bold ${met ? "" : "button-now"}`}>+1</button>)}
      </div>
      {isOpen && <LogForm key={form} goal={goal} log={form === "edit" && saved ? saved : undefined} onSaved={(id) => { setSavedId(id); close(); }} onCancel={close} />}
      <div role="status" className="text-right text-sm">
        {saved && !isOpen && <>
          Logged {amountText(saved.amount, goal.unit)} for {formatDate(saved.date)}
          <button onClick={undo} disabled={pending} className="text-button">Undo</button>
          <button onClick={() => setForm("edit")} aria-label={`Edit the new log, ${goal.title}`} className="text-button">Edit</button>
        </>}
      </div>
      <ErrorText>{error}</ErrorText>
    </div>
  );
}
