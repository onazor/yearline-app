"use client";

import { saveLog } from "@/app/actions";
import { unitFor } from "@/lib/format";
import type { Log, Step } from "@/lib/goals";
import { ErrorText } from "./ErrorText";
import { useSave } from "./useSave";

export type LogGoal = { id: number; title: string; unit: string; firstDate: string; lastDate: string };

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

  const amount = <input name="amount" type="number" step="any" required defaultValue={log?.amount ?? (isMoney ? "" : 1)} aria-label={`Amount in ${goal.unit}, ${goal.title}`} placeholder={isMoney ? "Amount" : undefined} className="field font-mono" />;

  if (amountOnly) return (
    <form onSubmit={submit}>
      <div className="flex gap-2"><div className="w-32">{amount}</div><button disabled={pending} className="button button-primary">Log</button></div>
      <ErrorText>{error}</ErrorText>
    </form>
  );

  return (
    <form onSubmit={submit} className="w-full py-2">
      {idea && <input type="hidden" name="stepId" value={idea.id} />}
      <div className="grid grid-cols-2 gap-3">
        <label className="label">Date<input name="date" type="date" required defaultValue={log?.date ?? goal.lastDate} min={goal.firstDate} max={goal.lastDate} className="field text-ink" /></label>
        <label className="label">Amount ({unitFor(2, goal.unit)})<span className="block text-ink">{amount}</span></label>
        <label className="label col-span-2">Note, optional<input name="note" defaultValue={log?.note ?? idea?.title} className="field text-ink" /></label>
        <label className="label col-span-2">Link, optional<input name="link" type="url" defaultValue={log?.link} placeholder="https://" className="field text-ink" /></label>
      </div>
      <ErrorText>{error}</ErrorText>
      <div className="mt-3 flex gap-2">
        <button disabled={pending} className="button button-primary">{log ? "Save changes" : "Save log"}</button>
        {onCancel && <button type="button" onClick={onCancel} className="button">Cancel</button>}
      </div>
    </form>
  );
}
