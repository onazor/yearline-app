"use client";

import { setFinishBy } from "@/app/actions";
import { ErrorText } from "./ErrorText";
import { useSave } from "./useSave";

// Q4 is the end of the year, which is saved as empty
export const finishQuarters = [["1", "Q1", "March 31"], ["2", "Q2", "June 30"], ["3", "Q3", "September 30"], ["", "Q4", "December 31"]];

export function FinishBy({ goalId, finishBy }: { goalId: number; finishBy: number | null }) {
  const { error, pending, save } = useSave();
  return (
    <>
      <select value={finishBy ?? ""} onChange={(e) => { const quarter = Number(e.target.value) || null; save(() => setFinishBy(goalId, quarter)); }} disabled={pending} aria-label="Finish by" className="-my-1.5 -ml-1 min-h-11 max-w-full rounded-md bg-transparent px-1 max-lg:text-base hover:bg-hover desk:min-h-8">{finishQuarters.map(([value, name, day]) => <option key={value} value={value}>{name}, by {day}</option>)}</select>
      <ErrorText>{error}</ErrorText>
    </>
  );
}
