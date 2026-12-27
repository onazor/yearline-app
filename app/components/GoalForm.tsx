"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createGoal, deleteGoal, updateGoal } from "@/app/actions";
import { periodName } from "@/lib/format";
import type { Goal } from "@/lib/goals";
import { periodResults, type Period } from "@/lib/progress";
import { categories } from "@/lib/schema";
import { ErrorText } from "./ErrorText";
import { finishOptions } from "./FinishBy";
import { useSave } from "./useSave";

// creates a goal, or edits the given one
export function GoalForm({ goal, year: firstYear, now }: { goal?: Goal; year: number; now: string }) {
  const router = useRouter();
  const { error, pending, save } = useSave();
  const [year, setYear] = useState(firstYear);
  const [type, setType] = useState<Goal["type"]>(goal?.type ?? "repeating");
  const [per, setPer] = useState<Period | "year">(goal?.period ?? "month");
  // a goal for the whole year is counted by month
  const period = per === "year" ? "month" : per;
  const [confirming, setConfirming] = useState(false);

  const options = year >= 2000 && year <= 2099 ? periodResults(year, period, [], []) : [];
  const currentStart = options.findLast((o) => o.start <= now)?.start ?? options[0]?.start;

  function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (goal) return save(() => updateGoal(goal.id, form), () => router.push(`/goals/${goal.id}`));
    save(async () => {
      const result = await createGoal(form);
      if ("error" in result) return result.error;
      router.push(`/goals/${result.id}`);
    });
  }

  return (
    <form onSubmit={submit} className="mt-6 max-w-xl space-y-4">
      <label className="label">Title<input name="title" required defaultValue={goal?.title} className="field text-ink" /></label>
      <div className="grid grid-cols-2 gap-3">
        <label className="label">Category<select name="category" defaultValue={goal?.category} className="field text-ink">{categories.map((c) => <option key={c}>{c}</option>)}</select></label>
        {goal ? <label className="label">Status<select name="status" defaultValue={goal.status} className="field text-ink"><option value="active">Active</option><option value="done">Done</option><option value="paused">Paused</option><option value="dropped">Dropped</option></select></label>
          : <label className="label">Year<input name="year" type="number" min="2000" max="2099" required value={year || ""} onChange={(e) => setYear(Number(e.target.value))} className="field text-ink" /></label>}
      </div>
      {goal?.period && <p className="text-sm text-muted">Pausing removes the target from the next {goal.period} on, including target changes you planned for later. Setting the goal back to Active restores the old target.</p>}

      {!goal && (
        <fieldset>
          <legend className="label">Type</legend>
          <label className="flex min-h-11 items-center gap-3"><input type="radio" name="type" value="repeating" checked={type === "repeating"} onChange={() => setType("repeating")} className="size-5 accent-action" />Repeating, such as 12 runs a month</label>
          <label className="flex min-h-11 items-center gap-3"><input type="radio" name="type" value="steps" checked={type === "steps"} onChange={() => setType("steps")} className="size-5 accent-action" />Steps, such as getting a certification</label>
        </fieldset>
      )}

      {type === "repeating" && <label className="label">Unit, such as runs, books, or PHP<input name="unit" required defaultValue={goal?.unit ?? ""} className="field text-ink" /></label>}
      {type === "repeating" && !goal && (
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="label">Target<input name="amount" inputMode="decimal" autoComplete="off" required className="field text-ink" /></label>
          <label className="label">For each<select name="period" value={per} onChange={(e) => setPer(e.target.value as Period | "year")} className="field text-ink"><option value="week">Week</option><option value="month">Month</option><option value="quarter">Quarter</option><option value="year">Year</option></select></label>
          <label className="label">Starting from<select key={`${year} ${period}`} name="startDate" defaultValue={currentStart} className="field text-ink">{options.map((o) => <option key={o.start} value={o.start}>{periodName(o, period)}</option>)}</select></label>
        </div>
      )}
      {type === "steps" && !goal && <label className="label">Finish by<select name="finishBy" defaultValue="" className="field text-ink">{finishOptions}</select></label>}
      {type === "steps" && !goal && <p className="text-sm text-muted">You can add the steps after you create the goal.</p>}

      <label className="label">Notes, optional<textarea name="notes" rows={4} defaultValue={goal?.notes} className="field py-2 text-ink" /></label>
      <ErrorText>{error}</ErrorText>
      <div className="flex flex-wrap gap-2">
        <button disabled={pending} className="button button-primary">{goal ? "Save goal" : "Create goal"}</button>
        <button type="button" onClick={() => router.back()} className="button">Cancel</button>
        {goal && !confirming && <button type="button" onClick={() => setConfirming(true)} className="button ml-auto">Delete goal</button>}
        {goal && confirming && <button type="button" disabled={pending} onClick={() => save(() => deleteGoal(goal.id), () => router.push(`/${goal.year}`))} className="button ml-auto">Yes, delete this goal and its steps</button>}
      </div>
    </form>
  );
}
