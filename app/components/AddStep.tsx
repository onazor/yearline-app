"use client";

import { addStep } from "@/app/actions";
import { ErrorText } from "./ErrorText";
import { useSave } from "./useSave";

export function AddStep({ goalId, noun = "step" }: { goalId: number; noun?: "step" | "idea" }) {
  const { error, pending, save } = useSave();

  function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    save(() => addStep(goalId, null, new FormData(form)), () => form.reset());
  }

  return (
    <form onSubmit={submit} className="border-t border-line pt-4">
      <div className="flex items-end gap-2">
        <label className="label flex-1">New {noun}<input name="title" required className="field text-ink" /></label>
        <button disabled={pending} className="button">Add {noun}</button>
      </div>
      <ErrorText>{error}</ErrorText>
    </form>
  );
}
