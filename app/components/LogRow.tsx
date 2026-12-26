"use client";

import { useRef, useState } from "react";
import { deleteLog } from "@/app/actions";
import { amountText, formatDate } from "@/lib/format";
import type { Log } from "@/lib/goals";
import { ErrorText } from "./ErrorText";
import { ExternalLink } from "./ExternalLink";
import { Icon } from "./Icon";
import { LogForm, type LogGoal } from "./LogForm";
import { useSave } from "./useSave";

// name shows the log as a finished thing with a tick, such as a book
export function LogRow({ log, goal, showTitle, name, extra }: { log: Log; goal: LogGoal; showTitle?: boolean; name?: string; extra?: string }) {
  const toggle = useRef<HTMLButtonElement>(null);
  const [editing, setEditing] = useState(false);
  const { error, pending, save } = useSave();

  const close = () => { setEditing(false); toggle.current?.focus(); };

  return (
    <li className={`group flex flex-wrap items-center justify-between gap-x-3 ${name ? "py-0.5" : "row py-1.5"}`}>
      <div className={`min-w-0 flex-1 text-sm wrap-anywhere ${name ? "relative pl-7" : ""}`}>
        {name && <p className="text-base leading-snug"><Icon path="M4 12.5l5.5 5.5L20 7" className="absolute top-0.5 left-0 size-4.5" /><span className="sr-only">Done, </span>{name}</p>}
        {showTitle && <p className="font-medium">{goal.title}</p>}
        <p className={name ? "text-muted" : ""}><span>{formatDate(log.date)}{!(name && log.amount === 1) && `, ${amountText(log.amount, goal.unit)}`}</span>{extra && <span className="text-muted">, {extra}</span>}</p>
        {log.note && log.note !== name && <p className="text-muted">{log.note}</p>}
        {log.link && <ExternalLink link={log.link} title={name ?? (log.note || goal.title)} />}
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
