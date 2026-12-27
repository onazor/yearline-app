"use client";

import { useRef, useState } from "react";
import { deleteLog, reopenLog } from "@/app/actions";
import { amountText, formatDate } from "@/lib/format";
import type { Log, Step } from "@/lib/goals";
import { Cover, Description } from "./Cover";
import { ErrorText } from "./ErrorText";
import { ExternalLink } from "./ExternalLink";
import { LogForm, type LogGoal } from "./LogForm";
import { useSave } from "./useSave";

// name shows the log as a finished thing that can be unticked, such as a book, and idea adds its picture and description
export function LogRow({ log, goal, showTitle, name, idea, extra }: { log: Log; goal: LogGoal; showTitle?: boolean; name?: string; idea?: Step; extra?: string }) {
  const toggle = useRef<HTMLButtonElement>(null);
  const [editing, setEditing] = useState(false);
  const { error, pending, save } = useSave();

  // a day with what was eaten or done on it
  const isDay = goal.daily && !name && log.amount === 1;

  const close = () => { setEditing(false); toggle.current?.focus(); };

  return (
    <li className={`group flex flex-wrap items-center justify-between ${name ? "gap-x-2.5 py-0.5" : "row gap-x-3 py-1.5"}`}>
      {name && <span className="flex min-h-11 items-center self-start desk:min-h-8"><input id={`log-${log.id}`} type="checkbox" checked={!pending} onChange={() => save(() => reopenLog(log.id))} disabled={pending} className="size-4.5 shrink-0 accent-action" /></span>}
      {idea && <Cover idea={idea} />}
      <div className="min-w-0 flex-1 text-sm wrap-anywhere">
        {name && <label htmlFor={`log-${log.id}`} className="flex min-h-11 cursor-pointer items-center py-1 text-base leading-snug desk:min-h-8">{name}</label>}
        {showTitle && <p className="font-medium">{goal.title}</p>}
        {isDay && log.note && <p className="text-base leading-snug">{log.note}</p>}
        <p className={name || (isDay && log.note) ? "text-muted" : ""}><span>{formatDate(log.date)}{!(log.amount === 1 && (name || isDay)) && `, ${amountText(log.amount, goal.unit)}`}</span>{extra && <span className="text-muted">, {extra}</span>}</p>
        {log.note && log.note !== name && !isDay && <p className="text-muted">{log.note}</p>}
        {log.link && <ExternalLink link={log.link} title={name ?? (log.note || goal.title)} />}
        {idea && <Description text={idea.description} title={idea.title} />}
        <ErrorText>{error}</ErrorText>
      </div>
      <div className={`row-actions flex shrink-0 ${name ? "self-start" : ""}`}>
        <button ref={toggle} onClick={() => (editing ? close() : setEditing(true))} aria-expanded={editing} aria-label={`${editing ? "Close" : "Edit"} log, ${goal.title}, ${formatDate(log.date)}`} className="text-button">{editing ? "Close" : "Edit"}</button>
        <button onClick={() => save(() => deleteLog(log.id))} disabled={pending} aria-label={`Delete log, ${goal.title}, ${formatDate(log.date)}`} className="text-button">Delete</button>
      </div>
      {editing && <LogForm goal={goal} log={log} onSaved={close} onCancel={close} />}
    </li>
  );
}
