"use client";

import { useState, useTransition } from "react";
import { deleteLog } from "@/app/actions";
import { amountText, formatDate } from "@/lib/format";
import type { Log } from "@/lib/goals";
import { connectionError, LogForm, type LogGoal } from "./LogForm";

export function LogRow({ log, goal, showTitle, extra }: { log: Log; goal: LogGoal; showTitle?: boolean; extra?: string }) {
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  const remove = () => startTransition(async () => {
    try { await deleteLog(log.id); } catch { setError(connectionError); }
  });

  if (editing) return <li className="border-t border-line"><LogForm goal={goal} log={log} onSaved={() => setEditing(false)} onCancel={() => setEditing(false)} /></li>;

  return (
    <li className="flex items-center justify-between gap-3 border-t border-line py-1">
      <div className="min-w-0 text-sm wrap-anywhere">
        {showTitle && <p>{goal.title}</p>}
        <p><span className="font-mono">{formatDate(log.date)}, {amountText(log.amount, goal.unit)}</span>{extra && <span className="text-muted">, {extra}</span>}</p>
        {log.note && <p className="text-muted">{log.note}</p>}
        {log.link && <a href={log.link} target="_blank" rel="noreferrer" className="text-muted underline">{log.link} (external)</a>}
        {error && <p role="alert" className="text-signal-error">{error}</p>}
      </div>
      <div className="flex shrink-0">
        <button onClick={() => setEditing(true)} aria-label={`Edit log, ${goal.title}, ${formatDate(log.date)}`} className="text-button">Edit</button>
        <button onClick={remove} disabled={pending} aria-label={`Delete log, ${goal.title}, ${formatDate(log.date)}`} className="text-button">Delete</button>
      </div>
    </li>
  );
}
