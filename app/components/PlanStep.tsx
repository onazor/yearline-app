"use client";

import { setStepQuarter } from "@/app/actions";
import { ErrorText } from "./ErrorText";
import { useSave } from "./useSave";

// one click plans the step for that quarter
export function PlanStep({ id, title, finishBy }: { id: number; title: string; finishBy: number | null }) {
  const { error, pending, save } = useSave();
  return (
    <li className="py-1">
      <div className="flex flex-wrap items-center justify-between gap-x-4">
        <p className="min-w-0 flex-1 basis-48 text-sm wrap-anywhere">{title}</p>
        <div className="flex gap-1">
          {[1, 2, 3, 4].slice(0, finishBy ?? 4).map((q) => <button key={q} onClick={() => save(() => setStepQuarter(id, q))} disabled={pending} aria-label={`Q${q}, plan ${title}`} className="button min-w-11 px-2 desk:min-h-7 desk:min-w-9">Q{q}</button>)}
        </div>
      </div>
      <ErrorText>{error}</ErrorText>
    </li>
  );
}
