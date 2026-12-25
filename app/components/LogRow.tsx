"use client";

import { useRef, useState } from "react";
import { deleteLog } from "@/app/actions";
import { amountText, formatDate } from "@/lib/format";
import type { Log } from "@/lib/goals";
import { ErrorText } from "./ErrorText";
import { LogForm, type LogGoal } from "./LogForm";
import { useSave } from "./useSave";

export function LogRow({ log, goal, showTitle, extra }: { log: Log; goal: LogGoal; showTitle?: boolean; extra?: string }) {
  const toggle = useRef<HTMLButtonElement>(null);
  const [editing, setEditing] = useState(false);
  const { error, pending, save } = useSave();

  const close = () => { setEditing(false); toggle.current?.focus(); };

  return (
    <li className="group row flex flex-wrap items-center justify-between gap-x-3 py-1.5">
      <div className="min-w-0 flex-1 text-sm wrap-anywhere">
        {showTitle && <p className="font-medium">{goal.title}</p>}
        <p><span>{formatDate(log.date)}, {amountText(log.amount, goal.unit)}</span>{extra && <span className="text-muted">, {extra}</span>}</p>
        {log.note && <p className="text-muted">{log.note}</p>}
        {log.link && <a href={log.link} target="_blank" rel="noreferrer" className="text-muted underline">{log.link} (external)</a>}
        <ErrorText>{error}</ErrorText>
      </div>
      <div className="row-actions flex shrink-0">
        <button ref={toggle} onClick={() => (editing ? close() : setEditing(true))} aria-expanded={editing} aria-label={`${editing ? "Close" : "Edit"} log, ${goal.title}, ${formatDate(log.date)}`} className="text-button">{editing ? "Close" : "Edit"}</button>
        <button onClick={() => save(() => deleteLog(log.id))} disabled={pending} aria-label={`Delete log, ${goal.title}, ${formatDate(log.date)}`} className="text-button">Delete</button>
      </div>
      {editing && <LogForm goal={goal} log={log} onSaved={close} onCancel={close} />}
    </li>
  );
}
