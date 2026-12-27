import { formatDate } from "@/lib/format";
import type { Goal, Step } from "@/lib/goals";
import { isStepBehind, quarterEnd, stepDoneDate, subSteps } from "@/lib/progress";
import { AddStep } from "./AddStep";
import { StepRow } from "./StepRow";

export function StepList({ goal, steps, canReorder, now }: { goal: Goal; steps: Step[]; canReorder: boolean; now: string }) {
  function stepInfo(step: Step) {
    const subs = subSteps(goal.steps, step.id);
    const doneDate = stepDoneDate(step, goal.steps);
    const pastQuarter = !!step.plannedQuarter && quarterEnd(goal.year, step.plannedQuarter) < now;
    const info = [
      subs.length > 0 && `${subs.filter((s) => s.doneDate).length} of ${subs.length} sub-steps`,
      doneDate ? `done ${formatDate(doneDate)}` : step.dueDate && `due ${formatDate(step.dueDate)}`,
      isStepBehind(step, goal.steps, goal.year, now, goal.finishBy) && (pastQuarter ? "past its planned quarter" : step.dueDate && step.dueDate < now ? "past its due date" : "past the quarter to finish by"),
    ].filter(Boolean).join(", ");
    return info.charAt(0).toUpperCase() + info.slice(1);
  }

  return (
    <ul>
      {steps.map((step) => {
        const subs = subSteps(goal.steps, step.id);
        return (
          <li key={step.id} className="row py-1.5">
            <StepRow step={step} share={subs.length ? subs.filter((s) => s.doneDate).length / subs.length : null} info={stepInfo(step)} canReorder={canReorder} finishBy={goal.finishBy} />
            {/* sub-steps and their add button hang on a line under the step they belong to */}
            {(subs.length > 0 || !step.doneDate) && (
              <div className="ml-2 border-l border-line pl-5">
                {subs.length > 0 && <ul>{subs.map((s) => <li key={s.id}><StepRow step={s} share={null} info={stepInfo(s)} canReorder /></li>)}</ul>}
                <AddStep goalId={goal.id} parent={step} noun="sub-step" />
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
