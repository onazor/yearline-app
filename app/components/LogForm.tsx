"use client";

import { saveLog } from "@/app/actions";
import { unitFor } from "@/lib/format";
import type { Source } from "@/lib/goal-source";
import type { Log, Step } from "@/lib/goals";
import { ErrorText } from "./ErrorText";
import { useSave } from "./useSave";
import { CheckIcon } from "./Icon";

export type LogGoal = { source?: Source["kind"]; id: number; title: string; unit: string; firstDate: string; lastDate: string; newDate: string; daily: boolean; todayLog?: Log; places?: Step[] };

// amountOnly hides the date, note, and link, so the log is saved for today, isMain makes its button the main one of the page, and noDate only asks what was eaten or done
export function LogForm({ goal, log, amountOnly, isMain, noDate, onSaved, onCancel }: { goal: LogGoal; log?: Log; amountOnly?: boolean; isMain?: boolean; noDate?: boolean; onSaved: (id: number) => void; onCancel?: () => void }) {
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
      <div className="flex gap-2"><div className="w-28">{amount}</div><button disabled={pending} className={`button ${isMain ? "button-primary" : ""}`}>Log</button></div>
      <ErrorText>{error}</ErrorText>
    </form>
  );

  // one log is one day, so it only needs the date and what it was
  if (goal.daily && (!log || (log.amount === 1 && !log.link))) return (
    <form onSubmit={submit} className="my-1.5 w-full rounded-md bg-sidebar p-3">
      <div className="flex flex-wrap items-end gap-3">
        {noDate && log ? <input type="hidden" name="date" value={log.date} /> : <label className="label w-40">Date<input name="date" type="date" required defaultValue={log?.date ?? goal.newDate} min={goal.firstDate} max={goal.lastDate} className="field text-ink" /></label>}
        <label className="label min-w-0 flex-1 basis-56">What was it?<input name="note" defaultValue={log?.note} autoFocus autoComplete="off" className="field text-ink" /></label>
        <div className="flex gap-2">
          <button disabled={pending} className="button button-primary"><CheckIcon />Save</button>
          <button type="button" onClick={onCancel} className="text-button">Close</button>
        </div>
      </div>
      <ErrorText>{error}</ErrorText>
    </form>
  );

  if (goal.places) {
    const place = goal.places.find((s) => s.id === log?.stepId);
    // an older note about the visit becomes the review
    const review = place?.review || (place && log && log.note !== place.title ? log.note : "");
    const title = place?.title ?? log?.note;
    return (
      <form onSubmit={submit} className="my-1.5 w-full rounded-md bg-sidebar p-3">
        <input type="hidden" name="amount" value={log?.amount ?? 1} />
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="label">Name<input name="title" required autoFocus={!title} autoComplete="off" defaultValue={title} className="field text-ink" /></label>
          <label className="label">Location, optional<input name="location" autoComplete="off" defaultValue={place?.location} className="field text-ink" /></label>
          <label className="label sm:col-span-2">Review, optional<textarea name="review" rows={3} autoFocus={!!title} defaultValue={review} placeholder="What you ate, what was good, and if you would go back" className="field py-1.5 text-ink" /></label>
          <label className="label">Date of the visit<input name="date" type="date" required defaultValue={log?.date ?? goal.newDate} min={goal.firstDate} max={goal.lastDate} className="field text-ink" /></label>
          <label className="label">Link, optional<input name="link" type="url" defaultValue={place?.link ?? log?.link} placeholder="https://" className="field text-ink" /></label>
        </div>
        <ErrorText>{error}</ErrorText>
        <div className="mt-3 flex gap-2">
          <button disabled={pending} className="button button-primary"><CheckIcon />Save</button>
          <button type="button" onClick={onCancel} className="text-button">Close</button>
        </div>
      </form>
    );
  }

  return (
    <form onSubmit={submit} className="my-1.5 w-full rounded-md bg-sidebar p-3">
      <div className="grid grid-cols-2 gap-3">
        <label className="label">Date<input name="date" type="date" required defaultValue={log?.date ?? goal.newDate} min={goal.firstDate} max={goal.lastDate} className="field text-ink" /></label>
        <label className="label">Amount ({unitFor(2, goal.unit)})<span className="block text-ink">{amount}</span></label>
        <label className="label col-span-2">Note, optional<input name="note" defaultValue={log?.note} className="field text-ink" /></label>
        <label className="label col-span-2">Link, optional<input name="link" type="url" defaultValue={log?.link} placeholder="https://" className="field text-ink" /></label>
      </div>
      <ErrorText>{error}</ErrorText>
      <div className="mt-3 flex gap-2">
        <button disabled={pending} className="button button-primary"><CheckIcon />{log ? "Save changes" : "Save log"}</button>
        {onCancel && <button type="button" onClick={onCancel} className="text-button">Cancel</button>}
      </div>
    </form>
  );
}
