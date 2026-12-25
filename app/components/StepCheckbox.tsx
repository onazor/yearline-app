"use client";

import { setStepDone } from "@/app/actions";
import { ErrorText } from "./ErrorText";
import { useSave } from "./useSave";

export function StepCheckbox({ id, title, done }: { id: number; title: string; done: boolean }) {
  const { error, pending, save } = useSave();

  // while saving, show the new state right away
  return (
    <div>
      <label className="flex min-h-11 cursor-pointer items-center gap-2.5 py-1 leading-snug desk:min-h-8">
        <input type="checkbox" checked={pending ? !done : done} onChange={() => save(() => setStepDone(id, !done))} className="size-4.5 shrink-0 accent-action" />
        <span className={`wrap-anywhere ${done ? "text-muted line-through" : ""}`}>{title}</span>
      </label>
      <ErrorText>{error}</ErrorText>
    </div>
  );
}
