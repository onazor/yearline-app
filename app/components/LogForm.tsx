"use client";

import { useState } from "react";
import { saveLog } from "@/app/actions";
import { splitItems, unitFor } from "@/lib/format";
import type { Log, Step } from "@/lib/goals";
import { ErrorText } from "./ErrorText";
import { useSave } from "./useSave";

export type LogGoal = { id: number; title: string; unit: string; firstDate: string; lastDate: string; newDate: string; daily: boolean; todayLog?: Log; common: string[] };

// amountOnly hides the date, note, and link, so the log is saved for today
export function LogForm({ goal, log, idea, amountOnly, onSaved, onCancel }: { goal: LogGoal; log?: Log; idea?: Step; amountOnly?: boolean; onSaved: (id: number) => void; onCancel?: () => void }) {
  const { error, pending, save } = useSave();
  const isMoney = goal.unit === "PHP";

  function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    save(async () => {
      const result = await saveLog(goal.id, log?.id ?? null, new FormData(form));
      if ("error" in result) return result.error;
      form.reset();
      onSaved(result.id);
    });
  }

  const amount = <input name="amount" type="number" step="any" required defaultValue={log?.amount ?? (isMoney ? "" : 1)} aria-label={`Amount in ${goal.unit}, ${goal.title}`} placeholder={isMoney ? "Amount" : undefined} className="field " />;

  if (amountOnly) return (
    <form onSubmit={submit}>
      <div className="flex gap-2"><div className="w-28">{amount}</div><button disabled={pending} className="button">Log</button></div>
      <ErrorText>{error}</ErrorText>
    </form>
  );

  return (
    <form onSubmit={submit} className="w-full py-2">
      {idea && <input type="hidden" name="stepId" value={idea.id} />}
      <div className="grid grid-cols-2 gap-3">
        <label className="label">Date<input name="date" type="date" required defaultValue={log?.date ?? goal.newDate} min={goal.firstDate} max={goal.lastDate} className="field text-ink" /></label>
        {/* one log is one day, so the amount and link only show when they were changed before */}
        {(!goal.daily || (log && log.amount !== 1)) && <label className="label">Amount ({unitFor(2, goal.unit)})<span className="block text-ink">{amount}</span></label>}
        {goal.daily ? <WhatField first={log?.note ?? idea?.title ?? ""} common={goal.common} autoFocus={!!log} />
          : <label className="label col-span-2">Note, optional<input name="note" defaultValue={log?.note ?? idea?.title} className="field text-ink" /></label>}
        {(!goal.daily || log?.link) && <label className="label col-span-2">Link, optional<input name="link" type="url" defaultValue={log?.link} placeholder="https://" className="field text-ink" /></label>}
      </div>
      <ErrorText>{error}</ErrorText>
      <div className="mt-3 flex gap-2">
        <button disabled={pending} className="button button-primary">{log ? "Save changes" : "Save log"}</button>
        {onCancel && <button type="button" onClick={onCancel} className="button">Cancel</button>}
      </div>
    </form>
  );
}

// what was eaten or done on a day, with buttons for the things written most often
function WhatField({ first, common, autoFocus }: { first: string; common: string[]; autoFocus: boolean }) {
  const [what, setWhat] = useState(first);
  const items = splitItems(what);
  const has = (name: string) => items.some((item) => item.toLowerCase() === name.toLowerCase());
  const toggle = (name: string) => setWhat((has(name) ? items.filter((item) => item.toLowerCase() !== name.toLowerCase()) : [...items, name]).join(", "));

  return (
    <div className="col-span-2">
      <label className="label">What was it? Use commas for more than one<input name="note" value={what} onChange={(e) => setWhat(e.target.value)} autoFocus={autoFocus} autoComplete="off" className="field text-ink" /></label>
      {common.length > 0 && (
        <div role="group" aria-label="Used before" className="mt-2 flex flex-wrap gap-2">
          {common.map((name) => <button key={name} type="button" onClick={() => toggle(name)} aria-pressed={has(name)} className={`button font-normal ${has(name) ? "border-action bg-hover" : ""}`}>{has(name) && <svg aria-hidden viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" className="mr-1.5 inline size-3"><path d="M2.5 6.5l2.5 2.5 4.5-5.5" /></svg>}{name}</button>)}
        </div>
      )}
    </div>
  );
}
