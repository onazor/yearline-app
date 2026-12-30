"use client";

import Link from "next/link";
import { setStepDropped, setStepQuarter } from "@/app/actions";
import type { Step } from "@/lib/goals";
import { ErrorText } from "./ErrorText";
import { useSave } from "./useSave";

// quarter is where the step is now
export function ReviewStep({ step, quarter, goalTitle, info }: { step: Step; quarter: number; goalTitle: string; info: string }) {
  const { error, pending, save } = useSave();
  return (
    <li className="row py-2 text-sm lg:px-2 lg:hover:bg-sidebar">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="min-w-0 flex-1 basis-56">
          <p className="font-medium wrap-anywhere max-lg:text-base">{step.title}</p>
          <p className="text-sm text-muted">{info}, <Link href={`/goals/${step.goalId}`} className="underline">{goalTitle}</Link></p>
        </div>
        <div className="flex gap-2">
          {quarter < 4 && <button disabled={pending} onClick={() => save(() => setStepQuarter(step.id, quarter + 1))} aria-label={`Move to Q${quarter + 1}, ${step.title}`} className="button">Move to Q{quarter + 1}</button>}
          <button disabled={pending} onClick={() => save(() => setStepDropped(step.id, true))} aria-label={`Drop, ${step.title}`} className="button">Drop</button>
        </div>
      </div>
      <ErrorText>{error}</ErrorText>
    </li>
  );
}
