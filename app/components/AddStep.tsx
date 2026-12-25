"use client";

import { useState, useTransition } from "react";
import { addStep } from "@/app/actions";
import { connectionError } from "./LogForm";

export function AddStep({ goalId }: { goalId: number }) {
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    startTransition(async () => {
      try {
        const message = await addStep(goalId, null, new FormData(form));
        setError(message ?? "");
        if (!message) form.reset();
      } catch {
        setError(connectionError);
      }
    });
  }

  return (
    <form onSubmit={submit} className="border-t border-line pt-4">
      <div className="flex items-end gap-2">
        <label className="label flex-1">New step<input name="title" required className="field text-ink" /></label>
        <button disabled={pending} className="button">Add step</button>
      </div>
      {error && <p role="alert" className="mt-2 text-sm text-signal-error">{error}</p>}
    </form>
  );
}
