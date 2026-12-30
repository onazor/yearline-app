"use client";

import { useState } from "react";
import { saveLog, saveStep, setStepDropped, setStepQuarter } from "@/app/actions";
import type { Step } from "@/lib/goals";
import { Cover, Description } from "./Cover";
import { ErrorText } from "./ErrorText";
import { ExternalLink, MapLink } from "./ExternalLink";
import type { LogGoal } from "./LogForm";
import { useSave } from "./useSave";
import { CheckIcon } from "./Icon";

// a named thing to do, such as a book, that is logged by ticking it
export function IdeaRow({ idea, goal, noun, canLog, canPlan }: { idea: Step; goal: LogGoal; noun: string; canLog: boolean; canPlan: boolean }) {
  const [editing, setEditing] = useState<boolean>();
  const { error, pending, save } = useSave();

  function log() {
    const form = new FormData();
    for (const [name, value] of Object.entries({ stepId: String(idea.id), note: idea.title, link: idea.link, date: goal.lastDate })) form.set(name, value);
    save(async () => { const result = await saveLog(goal.id, null, form); if ("error" in result) return result.error; });
  }

  function rename(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    save(() => saveStep(idea.id, form), () => setEditing(false));
  }

  if (editing) return (
    <li>
      <form onSubmit={rename} onKeyDown={(e) => { if (e.key === "Escape") setEditing(false); }} aria-label={`Edit ${noun}`} className="my-1.5 rounded-md bg-sidebar p-3">
        <div className="flex flex-wrap gap-3">
          <label className="label flex-1 basis-64">Title<input name="title" required autoFocus defaultValue={idea.title} className="field mt-1 text-ink" /></label>
          {goal.places && <label className="label flex-1 basis-64">Location, optional<input name="location" autoComplete="off" defaultValue={idea.location} className="field mt-1 text-ink" /></label>}
          <label className="label flex-1 basis-64">Link, optional<input name="link" type="url" defaultValue={idea.link} placeholder="https://" className="field mt-1 text-ink" /></label>
          <label className="label basis-full">Picture address, optional<input name="image" defaultValue={idea.image} placeholder="https://" className="field mt-1 text-ink" /></label>
          <label className="label basis-full">Description, optional<textarea name="description" rows={3} defaultValue={idea.description} className="field mt-1 py-1.5 text-ink" /></label>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button disabled={pending} className="button button-primary"><CheckIcon />Save</button>
          <button type="button" onClick={() => setEditing(false)} className="text-button">Cancel</button>
          <button type="button" disabled={pending} onClick={() => save(() => setStepDropped(idea.id, true))} className="text-button sm:ml-auto">Drop {noun}</button>
        </div>
        <ErrorText>{error}</ErrorText>
      </form>
    </li>
  );

  return (
    <li>
      <div className={`group flex items-start justify-between gap-x-2 ${idea.link ? "max-sm:flex-wrap" : ""}`}>
        <div className={`flex min-w-0 flex-1 gap-2.5 ${idea.link ? "max-sm:basis-full" : ""}`}>
          <span className="flex min-h-11 items-center self-start desk:min-h-8"><input id={`idea-${idea.id}`} type="checkbox" checked={false} onChange={log} disabled={!canLog || pending} className="size-4.5 shrink-0 accent-action" /></span>
          <Cover idea={idea} />
          <div className="min-w-0 flex-1">
            <label htmlFor={`idea-${idea.id}`} className={`flex min-h-11 items-center py-1 leading-snug wrap-anywhere desk:min-h-8 ${canLog ? "cursor-pointer" : ""}`}>{idea.title}</label>
            {idea.location && <div className="-mt-1 text-sm"><MapLink location={idea.location} title={idea.title} /></div>}
            {idea.link && <div className="-mt-1"><ExternalLink link={idea.link} title={idea.title} /></div>}
            <Description text={idea.description} title={idea.title} />
          </div>
        </div>
        <div className="ml-auto flex shrink-0 items-center">
          {canPlan && (
            <select value={idea.plannedQuarter ?? ""} onChange={(e) => { const quarter = Number(e.target.value) || null; save(() => setStepQuarter(idea.id, quarter)); }} disabled={pending} aria-label={`Planned quarter, ${idea.title}`} className="field-sizing-content min-h-11 rounded-md bg-transparent px-1 text-muted hover:bg-hover hover:text-ink desk:min-h-8 desk:text-sm">
              <option value="">Not planned</option>
              {[1, 2, 3, 4].map((q) => <option key={q} value={q}>Q{q}</option>)}
            </select>
          )}
          <button onClick={() => setEditing(true)} autoFocus={editing === false} aria-label={`Edit ${noun}, ${idea.title}`} className="text-button row-actions">Edit</button>
        </div>
      </div>
      <ErrorText>{error}</ErrorText>
    </li>
  );
}
