"use client";

import { useRef, useState } from "react";
import { saveStep, setStepDropped } from "@/app/actions";
import { fullDate } from "@/lib/format";
import type { Step } from "@/lib/goals";
import { ErrorText } from "./ErrorText";
import { LogForm, type LogGoal } from "./LogForm";
import { useSave } from "./useSave";

export function IdeaRow({ idea, goal, canLog }: { idea: Step; goal: LogGoal; canLog: boolean }) {
  const [open, setOpen] = useState<"" | "log" | "edit">("");
  const { error, pending, save } = useSave();
  const toggle = useRef<HTMLButtonElement>(null);
  const close = () => { setOpen(""); toggle.current?.focus(); };

  function rename(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    save(() => saveStep(idea.id, form), close);
  }

  return (
    <li className="group row py-0.5">
      <div className="flex min-h-11 items-center justify-between gap-3 desk:min-h-9">
        <p className="min-w-0 wrap-anywhere">{idea.title}{idea.doneDate && <span className="text-sm text-muted">, done {fullDate(idea.doneDate)}</span>}</p>
        <div className="row-actions flex shrink-0">
          {!open && canLog && !idea.doneDate && <button onClick={() => setOpen("log")} aria-label={`Log this, ${idea.title}`} className="text-button">Log this</button>}
          <button ref={toggle} onClick={() => (open ? close() : setOpen("edit"))} aria-expanded={!!open} aria-label={`${open ? "Close" : "Edit"} idea, ${idea.title}`} className="text-button">{open ? "Close" : "Edit"}</button>
        </div>
      </div>
      {open === "log" && <LogForm goal={goal} idea={idea} onSaved={close} onCancel={close} />}
      {open === "edit" && (
        <form onSubmit={rename} className="pb-3">
          <label className="label">Idea<input name="title" required defaultValue={idea.title} className="field text-ink" /></label>
          <div className="mt-3 flex flex-wrap gap-2">
            <button disabled={pending} className="button button-primary">Save idea</button>
            {!idea.doneDate && <button type="button" disabled={pending} onClick={() => save(() => setStepDropped(idea.id, true))} className="button">Drop idea</button>}
            <button type="button" onClick={close} className="button">Cancel</button>
          </div>
        </form>
      )}
      <ErrorText>{error}</ErrorText>
    </li>
  );
}
