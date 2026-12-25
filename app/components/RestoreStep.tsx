"use client";

import { setStepDropped } from "@/app/actions";
import { ErrorText } from "./ErrorText";
import { useSave } from "./useSave";

export function RestoreStep({ id, title }: { id: number; title: string }) {
  const { error, pending, save } = useSave();
  return <><ErrorText>{error}</ErrorText><button onClick={() => save(() => setStepDropped(id, false))} disabled={pending} aria-label={`Restore, ${title}`} className="text-button">Restore</button></>;
}
