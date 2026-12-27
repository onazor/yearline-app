import { asc, desc, type SQL } from "drizzle-orm";
import { db } from "./db.ts";
import { finishedDate, logDateRange, periodResults, repeatingStatus, stepsStatus, yearOf } from "./progress.ts";
import { goals, logs, steps, targets } from "./schema.ts";

// goals with everything needed to show their progress, newest logs first
export function findGoals(where: SQL) {
  return db.query.goals.findMany({
    where,
    orderBy: [asc(goals.sortOrder), asc(goals.id)],
    with: { targets: { orderBy: asc(targets.startDate) }, steps: { orderBy: [asc(steps.sortOrder), asc(steps.id)] }, logs: { orderBy: [desc(logs.date), desc(logs.id)] } },
  });
}

export type Goal = Awaited<ReturnType<typeof findGoals>>[number];
export type Log = Goal["logs"][number];
export type Step = Goal["steps"][number];

// the parts of a repeating goal that the log forms need
export function logGoal(goal: Goal, now: string) {
  const { from, to } = logDateRange(goal.year, goal.period!);
  return { id: goal.id, title: goal.title, unit: goal.unit!, firstDate: from, lastDate: to < now ? to : now };
}

// the log that was added last, which can have an older date
export const newestLog = (goal: Goal) => goal.logs.toSorted((a, b) => b.id - a.id).at(0);

export function statusText(goal: Goal, now: string) {
  if (goal.status !== "active") return { done: "Done", paused: "Paused", dropped: "Dropped" }[goal.status];
  // a goal is done as soon as all its steps are, also when that is early
  if (goal.type === "steps" && finishedDate(goal.steps)) return "Done";
  if (yearOf(now) < goal.year) return "Not started";
  const status = goal.type === "steps" ? stepsStatus(goal.steps, goal.year, now, goal.finishBy) : repeatingStatus(periodResults(goal.year, goal.period!, goal.targets, goal.logs), now);
  return status === "behind" ? "Behind" : "On track";
}
