"use client";

import { useState, useTransition } from "react";
import { setStepDone } from "@/app/actions";
import { connectionError } from "./LogForm";

export function StepCheckbox({ id, title, done }: { id: number; title: string; done: boolean }) {
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  const toggle = () => startTransition(async () => {
    try { setError((await setStepDone(id, !done)) ?? ""); } catch { setError(connectionError); }
  });

  // while saving, show the new state right away
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3">
      <input type="checkbox" checked={pending ? !done : done} onChange={toggle} className="size-5 shrink-0 accent-ink" />
      <span className={`wrap-anywhere ${done ? "text-muted line-through" : ""}`}>{title}</span>
      {error && <span role="alert" className="text-sm text-signal-error">{error}</span>}
    </label>
  );
}
