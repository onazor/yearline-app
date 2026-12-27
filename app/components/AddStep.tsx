"use client";

import { useRef, useState } from "react";
import { addStep } from "@/app/actions";
import type { Step } from "@/lib/goals";
import { ErrorText } from "./ErrorText";
import { Icon } from "./Icon";
import { useSave } from "./useSave";

// a button at the end of a list that opens a field in the same place, for a step, a sub-step of parent, or an idea such as a book
export function AddStep({ goalId, parent, quarter, noun = "step", quiet = !!parent, hasLink, hasLocation }: { goalId: number; parent?: Step; quarter?: number | null; noun?: string; quiet?: boolean; hasLink?: boolean; hasLocation?: boolean }) {
  const [open, setOpen] = useState<boolean>();
  const { error, pending, save } = useSave();
  const input = useRef<HTMLInputElement>(null);
  const place = parent ? ` in ${parent.title}` : quarter ? ` in Q${quarter}` : "";

  // stays open after saving, so several can be added in a row
  function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    save(() => addStep(goalId, parent?.id ?? null, new FormData(form)), () => { form.reset(); input.current?.focus(); });
  }

  // open is false only after closing, so the focus goes back to the button then
  if (!open) return (
    <button onClick={() => setOpen(true)} autoFocus={open === false} aria-label={`Add ${noun}${place}`} className={`inline-flex items-center gap-3 [--icon:currentColor] ${quiet ? "text-button -ml-2" : "button mt-4"}`}>
      <Icon path="M12 5v14M5 12h14" className="size-4" />Add {noun}
    </button>
  );

  return (
    <form onSubmit={submit} onKeyDown={(e) => { if (e.key === "Escape") setOpen(false); }} className={`rounded-md bg-sidebar p-3 ${quiet ? "my-1.5" : "mt-4"}`}>
      {quarter && <input type="hidden" name="quarter" value={quarter} />}
      <div className="flex flex-wrap gap-3">
        <label className="label flex-1 basis-52 wrap-anywhere">New {noun}{place}<input ref={input} name="title" required autoFocus autoComplete="off" className="field mt-1 text-ink" /></label>
        {hasLocation && <label className="label flex-1 basis-52">Location, optional<input name="location" autoComplete="off" className="field mt-1 text-ink" /></label>}
        {hasLink && <label className="label flex-1 basis-52">Link, optional<input name="link" type="url" placeholder="https://" autoComplete="off" className="field mt-1 text-ink" /></label>}
      </div>
      <div className="mt-3 flex gap-2">
        <button disabled={pending} className="button button-primary">Add {noun}</button>
        <button type="button" onClick={() => setOpen(false)} className="button">Close</button>
      </div>
      <ErrorText>{error}</ErrorText>
    </form>
  );
}
