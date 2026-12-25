"use client";

import { useState, useTransition } from "react";
import { deleteLog, saveLog } from "@/app/actions";
import { amountText, formatDate } from "@/lib/format";
import type { Log } from "@/lib/goals";
import { connectionError, LogForm, type LogGoal } from "./LogForm";

// newest is the goal's last added log, used to show what was just saved
export function QuickLog({ goal, newest, canLogToday }: { goal: LogGoal; newest?: Log; canLogToday: boolean }) {
  const [form, setForm] = useState<"closed" | "new" | "edit">("closed");
  const [savedId, setSavedId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const saved = newest && newest.id === savedId ? newest : null;

  function run(action: () => Promise<void>) {
    startTransition(async () => {
      try { setError(""); await action(); } catch { setError(connectionError); }
    });
  }

  const addOne = () => run(async () => {
    const result = await saveLog(goal.id, null, new FormData());
    if ("error" in result) setError(result.error); else setSavedId(result.id);
  });
  const undo = () => run(async () => { await deleteLog(savedId!); setSavedId(null); });
  const close = (id: number) => { setSavedId(id); setForm("closed"); };

  if (form !== "closed") return <div className="basis-full"><LogForm goal={goal} log={form === "edit" && saved ? saved : undefined} onSaved={close} onCancel={() => setForm("closed")} /></div>;

  return (
    <div className="ml-auto">
      <div className="flex justify-end gap-1">
        <button onClick={() => setForm("new")} aria-label={`Log with details, ${goal.title}`} className="text-button">{canLogToday ? "Details" : "Add a log"}</button>
        {canLogToday && (goal.unit === "PHP" ? <LogForm goal={goal} amountOnly onSaved={setSavedId} /> : <button onClick={addOne} disabled={pending} aria-label={`+1, ${goal.title}`} className="button button-primary min-w-16 text-base">+1</button>)}
      </div>
      <div role="status" className="text-right text-sm">
        {saved && <>
          Logged {amountText(saved.amount, goal.unit)} for {formatDate(saved.date)}
          <button onClick={undo} disabled={pending} className="text-button">Undo</button>
          <button onClick={() => setForm("edit")} className="text-button">Edit</button>
        </>}
      </div>
      {error && <p role="alert" className="text-sm text-signal-error">{error}</p>}
    </div>
  );
}
