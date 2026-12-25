"use client";

import { useState, useTransition } from "react";
import { setStepDropped } from "@/app/actions";
import { connectionError } from "./LogForm";

export function RestoreStep({ id, title }: { id: number; title: string }) {
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const restore = () => startTransition(async () => {
    try { await setStepDropped(id, false); } catch { setError(connectionError); }
  });
  return <>{error && <span role="alert" className="text-sm text-signal-error">{error}</span>}<button onClick={restore} disabled={pending} aria-label={`Restore step, ${title}`} className="text-button">Restore</button></>;
}
