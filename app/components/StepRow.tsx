"use client";

import { useRef, useState } from "react";
import { addStep, moveStep, saveStep, setStepDropped, setStepQuarter } from "@/app/actions";
import type { Step } from "@/lib/goals";
import { ErrorText } from "./ErrorText";
import { StepCheckbox } from "./StepCheckbox";
import { useSave } from "./useSave";

// info is a short line such as "2 of 4 sub-steps, due Mar 10"
export function StepRow({ step, subCount, info, canReorder }: { step: Step; subCount: number; info: string; canReorder: boolean }) {
  const [editing, setEditing] = useState(false);
  const { error, pending, save } = useSave();
  const toggle = useRef<HTMLButtonElement>(null);
  const isTop = !step.parentId;

  function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    save(() => saveStep(step.id, form), () => { setEditing(false); toggle.current?.focus(); });
  }

  function addSubStep(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    save(() => addStep(step.goalId, step.id, new FormData(form)), () => form.reset());
  }

  return (
    <div>
      <div className="group flex flex-wrap items-center justify-between gap-x-3">
        <div className="min-w-0 flex-1 basis-32">
          {subCount ? <p className="flex min-h-11 items-center py-1 leading-snug font-medium desk:min-h-8 wrap-anywhere">{step.title}</p> : <StepCheckbox id={step.id} title={step.title} done={!!step.doneDate} />}
          {info && <p className={`-mt-1 mb-1 text-sm text-muted ${subCount ? "" : "pl-7"}`}>{info}</p>}
        </div>
        <div className="ml-auto flex items-center">
          {isTop && (
            <select value={step.plannedQuarter ?? ""} onChange={(e) => { const quarter = Number(e.target.value) || null; save(() => setStepQuarter(step.id, quarter)); }} disabled={pending} aria-label={`Planned quarter, ${step.title}`} className="field-sizing-content min-h-11 rounded-md bg-transparent px-1 text-muted hover:bg-hover hover:text-ink desk:min-h-8 desk:text-sm">
              <option value="">Not planned</option>
              {[1, 2, 3, 4].map((q) => <option key={q} value={q}>Q{q}</option>)}
            </select>
          )}
          <button ref={toggle} onClick={() => setEditing(!editing)} aria-expanded={editing} aria-label={`${editing ? "Close" : "Edit"} step, ${step.title}`} className="text-button row-actions">{editing ? "Close" : "Edit"}</button>
        </div>
      </div>
      <ErrorText>{error}</ErrorText>
      {editing && (
        <div className="space-y-3 pb-4">
          <form onSubmit={submit} className="grid grid-cols-2 gap-3">
            <label className="label col-span-2">Title<input name="title" required defaultValue={step.title} className="field text-ink" /></label>
            <label className="label">Due date, optional<input name="dueDate" type="date" defaultValue={step.dueDate ?? ""} className="field text-ink" /></label>
            {step.doneDate && !subCount && <label className="label">Done on<input name="doneDate" type="date" required defaultValue={step.doneDate} className="field text-ink" /></label>}
            <div className="col-span-2 flex flex-wrap gap-2">
              <button disabled={pending} className="button button-primary">Save step</button>
              {canReorder && <button type="button" disabled={pending} onClick={() => save(() => moveStep(step.id, -1))} className="button">Move up</button>}
              {canReorder && <button type="button" disabled={pending} onClick={() => save(() => moveStep(step.id, 1))} className="button">Move down</button>}
              <button type="button" disabled={pending} onClick={() => save(() => setStepDropped(step.id, true))} className="button">Drop step</button>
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
