import { formatDate } from "@/lib/format";
import type { Goal, Step } from "@/lib/goals";
import { isStepBehind, quarterEnd, stepDoneDate, subSteps } from "@/lib/progress";
import { StepRow } from "./StepRow";

export function StepList({ goal, steps, canReorder, now }: { goal: Goal; steps: Step[]; canReorder: boolean; now: string }) {
  function stepInfo(step: Step) {
    const subs = subSteps(goal.steps, step.id);
    const doneDate = stepDoneDate(step, goal.steps);
    const pastQuarter = !!step.plannedQuarter && quarterEnd(goal.year, step.plannedQuarter) < now;
    const info = [
      subs.length > 0 && `${subs.filter((s) => s.doneDate).length} of ${subs.length} sub-steps`,
      doneDate ? `done ${formatDate(doneDate)}` : step.dueDate && `due ${formatDate(step.dueDate)}`,
      isStepBehind(step, goal.steps, goal.year, now) && (pastQuarter ? "past its planned quarter" : "past its due date"),
    ].filter(Boolean).join(", ");
    return info.charAt(0).toUpperCase() + info.slice(1);
  }

  return (
    <ul>
      {steps.map((step) => {
        const subs = subSteps(goal.steps, step.id);
        return (
          <li key={step.id} className="border-line not-last:border-b">
            <StepRow step={step} subCount={subs.length} info={stepInfo(step)} canReorder={canReorder} />
            {subs.length > 0 && <ul className="pl-4 sm:pl-8">{subs.map((s) => <li key={s.id}><StepRow step={s} subCount={0} info={stepInfo(s)} canReorder /></li>)}</ul>}
          </li>
        );
      })}
    </ul>
  );
}
