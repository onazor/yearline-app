"use client";

import { useState, useTransition } from "react";
import { addStep, moveStep, saveStep, setStepDropped, setStepQuarter } from "@/app/actions";
import type { Step } from "@/lib/goals";
import { connectionError } from "./LogForm";
import { StepCheckbox } from "./StepCheckbox";

// info is a short line such as "2 of 4 sub-steps, due Mar 10"
export function StepRow({ step, subCount, info, canReorder }: { step: Step; subCount: number; info: string; canReorder: boolean }) {
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const isTop = !step.parentId;

  function run(action: () => Promise<string | void>, onDone?: () => void) {
    startTransition(async () => {
      try {
        const message = await action();
        setError(message ?? "");
        if (!message) onDone?.();
      } catch {
        setError(connectionError);
      }
    });
  }

  function save(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    run(() => saveStep(step.id, form), () => setEditing(false));
  }

  function addSubStep(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    run(() => addStep(step.goalId, step.id, new FormData(form)), () => form.reset());
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-x-3">
        <div className="min-w-0 flex-1 basis-32">
          {subCount ? <p className="flex min-h-11 items-center font-semibold wrap-anywhere">{step.title}</p> : <StepCheckbox id={step.id} title={step.title} done={!!step.doneDate} />}
          {info && <p className={`text-sm text-muted ${subCount ? "" : "pl-8"}`}>{info}</p>}
        </div>
        <div className="ml-auto flex items-center">
          {isTop && (
            <select value={step.plannedQuarter ?? ""} onChange={(e) => { const quarter = Number(e.target.value) || null; run(() => setStepQuarter(step.id, quarter)); }} disabled={pending} aria-label={`Planned quarter, ${step.title}`} className="min-h-11 rounded-sm border border-control-border bg-surface px-2 text-sm">
              <option value="">Not planned</option>
              {[1, 2, 3, 4].map((q) => <option key={q} value={q}>Q{q}</option>)}
            </select>
          )}
          <button onClick={() => setEditing(!editing)} aria-expanded={editing} aria-label={`${editing ? "Close" : "Edit"} step, ${step.title}`} className="text-button">{editing ? "Close" : "Edit"}</button>
        </div>
      </div>
      {error && <p role="alert" className="text-sm text-signal-error">{error}</p>}
      {editing && (
        <div className="space-y-3 pb-4">
          <form onSubmit={save} className="grid grid-cols-2 gap-3">
            <label className="label col-span-2">Title<input name="title" required defaultValue={step.title} className="field text-ink" /></label>
            <label className="label">Due date, optional<input name="dueDate" type="date" defaultValue={step.dueDate ?? ""} className="field text-ink" /></label>
            {step.doneDate && !subCount && <label className="label">Done on<input name="doneDate" type="date" required defaultValue={step.doneDate} className="field text-ink" /></label>}
            <div className="col-span-2 flex flex-wrap gap-2">
              <button disabled={pending} className="button button-primary">Save step</button>
              {canReorder && <button type="button" disabled={pending} onClick={() => run(() => moveStep(step.id, -1))} className="button">Move up</button>}
              {canReorder && <button type="button" disabled={pending} onClick={() => run(() => moveStep(step.id, 1))} className="button">Move down</button>}
              <button type="button" disabled={pending} onClick={() => run(() => setStepDropped(step.id, true))} className="button">Drop step</button>
            </div>
          </form>
          {isTop && (
            <form onSubmit={addSubStep} className="flex items-end gap-2">
              <label className="label flex-1">New sub-step<input name="title" required className="field text-ink" /></label>
              <button disabled={pending} className="button">Add</button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
