"use client";

import Link from "next/link";
import { useState } from "react";
import { deleteLog, reopenLog } from "@/app/actions";
import { amountText, formatDate } from "@/lib/format";
import { sourceNames, sourcePages } from "@/lib/goal-source";
import type { Log, Step } from "@/lib/goals";
import { Cover, Description } from "./Cover";
import { ErrorText } from "./ErrorText";
import { ExternalLink, MapLink } from "./ExternalLink";
import { LogForm, type LogGoal } from "./LogForm";
import { useSave } from "./useSave";

// name shows the log as a finished thing that can be unticked, such as a book, and idea adds its picture and description
export function LogRow({ log, goal, showTitle, name, idea }: { log: Log; goal: LogGoal; showTitle?: boolean; name?: string; idea?: Step }) {
  const [editing, setEditing] = useState<boolean>();
  const { error, pending, save } = useSave();

  // a log of a day says what was eaten or done, so "1 day" is left out
  const isDay = goal.daily && !name && log.amount === 1;
  const inList = !name && !showTitle;

  const close = () => setEditing(false);

  // a negative id is an entry of the section that this goal is connected to, so it can only be changed there
  if (log.id < 0 && goal.source) return (
    <li className="-mx-2 flex items-center gap-3 rounded-md px-2 py-0.5 text-sm hover:bg-sidebar">
      <span className="w-24 shrink-0 leading-6 text-muted">{formatDate(log.date)}</span>
      <span className="min-w-0 flex-1 text-base leading-6 wrap-anywhere">{goal.unit === "PHP" && `${amountText(log.amount, goal.unit)}, `}{log.note}</span>
      <Link href={`${sourcePages[goal.source]}?filter=date.${goal.source === "savings" ? `in.${log.date.slice(0, 7)}` : `on.${log.date}`}`} aria-label={`${sourceNames[goal.source]}, ${formatDate(log.date)}`} className="link shrink-0">{goal.source === "savings" ? "Income" : sourceNames[goal.source]}</Link>
    </li>
  );

  return (
    <li className={`group flex flex-wrap items-center justify-between ${name ? "gap-x-2.5 py-0.5" : inList ? "-mx-2 gap-x-3 rounded-md px-2 py-0.5 hover:bg-sidebar" : "row gap-x-3 py-1 lg:px-2"}`}>
      {name && <span className="flex min-h-11 items-center self-start desk:min-h-8"><input id={`log-${log.id}`} type="checkbox" checked={!pending} onChange={() => save(() => reopenLog(log.id))} disabled={pending} className="size-4.5 shrink-0 accent-action" /></span>}
      {idea && <Cover idea={idea} />}
      <div className={`min-w-0 flex-1 text-sm wrap-anywhere ${idea?.review ? "max-sm:basis-3/4" : ""}`}>
        {/* in a list of logs, the dates are in one column and the rest is next to it */}
        {inList ? (
          <div className="py-1 sm:flex sm:gap-3">
            <p className="w-24 shrink-0 leading-6 text-muted">{formatDate(log.date)}</p>
            <div className="min-w-0 flex-1">
              <p className="text-base leading-6">{!isDay && amountText(log.amount, goal.unit)}{!isDay && log.note && ", "}{log.note || (isDay && <span className="text-muted">Nothing written</span>)}</p>
              {log.link && <ExternalLink link={log.link} title={log.note || goal.title} />}
            </div>
          </div>
        ) : showTitle ? <>
          <p className="font-medium">{goal.title}</p>
          <p className="text-muted">{[formatDate(log.date), !isDay && amountText(log.amount, goal.unit), log.note].filter(Boolean).join(", ")}</p>
          {log.link && <ExternalLink link={log.link} title={log.note || goal.title} />}
        </> : <>
          {name && <label htmlFor={`log-${log.id}`} className="flex min-h-11 cursor-pointer items-center py-1 text-base leading-snug desk:min-h-8">{name}</label>}
          <p className="text-muted">{formatDate(log.date)}{log.amount !== 1 && `, ${amountText(log.amount, goal.unit)}`}</p>
          {log.note && log.note !== name && <p className="text-muted">{log.note}</p>}
          {log.link && <ExternalLink link={log.link} title={name ?? goal.title} />}
          {idea?.location && <div><MapLink location={idea.location} title={idea.title} /></div>}
          {idea?.review ? <p className="max-w-2xl py-1 text-base leading-snug whitespace-pre-line">{idea.review}</p> : idea && <Description text={idea.description} title={idea.title} />}
          {name && goal.places && !idea?.review && !editing && <button onClick={() => setEditing(true)} aria-label={`Write a review, ${name}`} className="text-button -ml-2">Write a review</button>}
        </>}
        <ErrorText>{error}</ErrorText>
      </div>
      {!editing && <div className={`row-actions flex shrink-0 ${name || inList ? "self-start" : ""} ${idea?.review ? "ml-auto" : ""}`}>
        <button onClick={() => setEditing(true)} autoFocus={editing === false} aria-label={`Edit log, ${goal.title}, ${formatDate(log.date)}`} className="text-button">Edit</button>
        <button onClick={() => save(() => deleteLog(log.id))} disabled={pending} aria-label={`Delete log, ${goal.title}, ${formatDate(log.date)}`} className="text-button">Delete</button>
      </div>}
      {editing && <LogForm goal={goal} log={log} onSaved={close} onCancel={close} />}
    </li>
  );
}
