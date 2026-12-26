"use client";

import { deleteTarget, saveTarget, saveYearTarget } from "@/app/actions";
import { ErrorText } from "./ErrorText";
import { useSave } from "./useSave";

export type PeriodOption = { start: string; name: string };

export function TargetForm({ goalId, unit, period, options, defaultStart, yearly }: { goalId: number; unit: string; period: string; options: PeriodOption[]; defaultStart: string; yearly: boolean }) {
  const { error, pending, save } = useSave();

  function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    save(() => saveTarget(goalId, new FormData(form)), () => form.reset());
  }

  return (
    <form onSubmit={submit} className="pt-3">
      <div className="flex flex-wrap items-end gap-3">
        <label className="label">New target, {unit}<input name="amount" inputMode="decimal" autoComplete="off" required className="field text-ink" /></label>
        <label className="label">For each<select name="per" defaultValue={yearly ? "year" : period} className="field text-ink"><option value={period}>{period.charAt(0).toUpperCase() + period.slice(1)}</option><option value="year">Year</option></select></label>
        <label className="label">Starting from<select name="startDate" defaultValue={defaultStart} className="field text-ink">{options.map((o) => <option key={o.start} value={o.start}>{o.name}</option>)}</select></label>
        <button disabled={pending} className="button">Change target</button>
      </div>
      <p className="mt-2 text-sm text-muted">Results before this date stay the same. A target for the year is spread evenly over its months, so you can still see if you are behind.</p>
      <ErrorText>{error}</ErrorText>
    </form>
  );
}

// for books and other things that are counted for the year
export function YearTargetForm({ goalId, unit, year, total }: { goalId: number; unit: string; year: number; total: number }) {
  const { error, pending, save } = useSave();

  function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    save(() => saveYearTarget(goalId, form));
  }

  return (
    <form onSubmit={submit}>
      <label htmlFor="year-target" className="label">How many {unit} in {year}?</label>
      <div className="mt-1 flex gap-2">
        <input id="year-target" name="total" inputMode="numeric" autoComplete="off" required defaultValue={total} className="field max-w-24 text-ink" />
        <button disabled={pending} className="button button-primary">Save target</button>
      </div>
      <ErrorText>{error}</ErrorText>
    </form>
  );
}

export function DeleteTarget({ id, label }: { id: number; label: string }) {
  const { error, pending, save } = useSave();
  return <><button onClick={() => save(() => deleteTarget(id))} disabled={pending} aria-label={`Delete target, ${label}`} className="text-button">Delete</button><ErrorText>{error}</ErrorText></>;
}
