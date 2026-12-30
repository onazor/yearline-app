"use client";

import { useState } from "react";
import { moveStep, saveStep, setStepDropped, setStepQuarter } from "@/app/actions";
import type { Step } from "@/lib/goals";
import { ErrorText } from "./ErrorText";
import { StepCheckbox } from "./StepCheckbox";
import { useSave } from "./useSave";
import { CheckIcon } from "./Icon";

// share is how much of its sub-steps is done, or null without sub-steps, and info is a short line such as "2 of 4 sub-steps, due Mar 10"
export function StepRow({ step, share, info, canReorder, finishBy }: { step: Step; share: number | null; info: string; canReorder: boolean; finishBy?: number | null }) {
  const [editing, setEditing] = useState<boolean>();
  const { error, pending, save } = useSave();
  const isTop = !step.parentId;
  const noun = isTop ? "step" : "sub-step";

  function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    save(() => saveStep(step.id, form), () => setEditing(false));
  }

  // the form takes the place of the row
  if (editing) return (
    <form onSubmit={submit} onKeyDown={(e) => { if (e.key === "Escape") setEditing(false); }} aria-label={`Edit ${noun}`} className="my-1.5 rounded-md bg-sidebar p-3">
      <div className="flex flex-wrap gap-3">
        <label className="label flex-1 basis-64">{isTop ? "Step" : "Sub-step"}<input name="title" required autoFocus defaultValue={step.title} className="field mt-1 text-ink" /></label>
        <label className="label">Due date, optional<input name="dueDate" type="date" defaultValue={step.dueDate ?? ""} className="field mt-1 text-ink" /></label>
        {step.doneDate && share === null && <label className="label">Done on<input name="doneDate" type="date" required defaultValue={step.doneDate} className="field mt-1 text-ink" /></label>}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button disabled={pending} className="button button-primary"><CheckIcon />Save</button>
        <button type="button" onClick={() => setEditing(false)} className="text-button">Cancel</button>
        <div className="flex flex-wrap sm:ml-auto">
          {canReorder && <button type="button" disabled={pending} onClick={() => save(() => moveStep(step.id, -1))} className="text-button">Move up</button>}
          {canReorder && <button type="button" disabled={pending} onClick={() => save(() => moveStep(step.id, 1))} className="text-button">Move down</button>}
          <button type="button" disabled={pending} onClick={() => save(() => setStepDropped(step.id, true))} className="text-button">Drop {noun}</button>
        </div>
      </div>
      <ErrorText>{error}</ErrorText>
    </form>
  );

  return (
    <div className={isTop ? "font-medium" : ""}>
      <div className="group flex items-start justify-between gap-x-2">
        <div className="min-w-0 flex-1">
          {share === null ? <StepCheckbox id={step.id} title={step.title} done={!!step.doneDate} /> : (
            <p className="flex min-h-11 items-center gap-2.5 py-1 leading-snug desk:min-h-8"><Ring share={share} /><span className={`wrap-anywhere ${share === 1 ? "text-muted line-through" : ""}`}>{step.title}</span></p>
          )}
          {info && <p className="-mt-1 mb-1 pl-7 text-sm font-normal text-muted">{info}</p>}
        </div>
        <div className="flex shrink-0 items-center">
          {isTop && (
            <select value={step.plannedQuarter ?? ""} onChange={(e) => { const quarter = Number(e.target.value) || null; save(() => setStepQuarter(step.id, quarter)); }} disabled={pending} aria-label={`Planned quarter, ${step.title}`} className="field-sizing-content min-h-11 rounded-md bg-transparent px-1 text-muted hover:bg-hover hover:text-ink desk:min-h-8 desk:text-sm">
              <option value="">Not planned</option>
              {/* a goal that finishes by Q2 needs no later quarters */}
              {[1, 2, 3, 4].filter((q) => q <= (finishBy ?? 4) || q === step.plannedQuarter).map((q) => <option key={q} value={q}>Q{q}</option>)}
            </select>
          )}
          <button onClick={() => setEditing(true)} autoFocus={editing === false} aria-label={`Edit ${noun}, ${step.title}`} className="text-button row-actions">Edit</button>
        </div>
      </div>
      <ErrorText>{error}</ErrorText>
    </div>
  );
}

// a small circle in place of the checkbox, because a step with sub-steps is done when they are
const Ring = ({ share }: { share: number }) => (
  <svg aria-hidden viewBox="0 0 18 18" fill="none" strokeWidth="2.5" className="size-4.5 shrink-0 -rotate-90">
    <circle cx="9" cy="9" r="7" className="stroke-control-border" />
    {share > 0 && <circle cx="9" cy="9" r="7" pathLength="1" strokeDasharray={`${share} 1`} className="stroke-accent" />}
  </svg>
);
