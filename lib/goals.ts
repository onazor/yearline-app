import { asc, desc, type SQL } from "drizzle-orm";
import { db } from "./db.ts";
import { addDays, addUp, finishedDate, isYearly, lastTarget, logDateRange, periodResults, periodStarts, planResults, repeatingStatus, stepsStatus, wholePart, yearOf } from "./progress.ts";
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

// a goal in days, such as eating fruit, has one log per day that says what it was
export const countsDays = (unit: string | null) => /^days?$/i.test(unit ?? "");

// restaurants have a location and a review
export const countsPlaces = (unit: string | null) => /^restaurants?$/i.test(unit ?? "");

// the parts of a repeating goal that the log forms need
export function logGoal(goal: Goal, now: string) {
  const { from, to } = logDateRange(goal.year, goal.period!);
  const lastDate = to < now ? to : now;
  const daily = countsDays(goal.unit);
  // a new log starts on the last day without a log
  let newDate = lastDate;
  while (daily && newDate > from && goal.logs.some((l) => l.date === newDate)) newDate = addDays(newDate, -1);
  return { id: goal.id, title: goal.title, unit: goal.unit!, firstDate: from, lastDate, newDate, daily, todayLog: daily ? goal.logs.find((l) => l.date === now) : undefined, places: countsPlaces(goal.unit) ? goal.steps : undefined };
}

// the log that was added last, which can have an older date
export const newestLog = (goal: Goal) => goal.logs.toSorted((a, b) => b.id - a.id).at(0);

export const yearTotal = (goal: Goal) => wholePart((lastTarget(goal.targets)?.amount ?? 0) * periodStarts(goal.year, goal.period!).length);

// a goal of up to 50 a year, such as books or hikes, is shown as a list of named things for each quarter
export const isList = (goal: Goal) => goal.unit !== "PHP" && yearTotal(goal) > 0 && yearTotal(goal) <= 50;

// a list with a target for the whole year has no fixed number per quarter, so the quarters follow the plan
export const followsPlan = (goal: Goal) => isList(goal) && isYearly(goal.targets);

export function goalResults(goal: Goal) {
  const results = periodResults(goal.year, goal.period!, goal.targets, goal.logs);
  return followsPlan(goal) ? planResults(results, goal.steps, goal.targets) : results;
}

// the target of the year always counts, also when less than that is planned
export const yearResult = (goal: Goal) => addUp(periodResults(goal.year, goal.period!, goal.targets, goal.logs));

// how many of the year have no quarter yet, such as 2 of 6 books
export const notPlanned = (goal: Goal) => (followsPlan(goal) ? Math.max(0, yearResult(goal).target - addUp(goalResults(goal)).target) : 0);

export function statusText(goal: Goal, now: string) {
  if (goal.status !== "active") return { done: "Done", paused: "Paused", dropped: "Dropped" }[goal.status];
  // a goal is done as soon as all its steps are, also when that is early
  if (goal.type === "steps" && finishedDate(goal.steps)) return "Done";
  if (yearOf(now) < goal.year) return "Not started";
  const status = goal.type === "steps" ? stepsStatus(goal.steps, goal.year, now, goal.finishBy) : repeatingStatus(goalResults(goal), now);
  return status === "behind" ? "Behind" : "On track";
}
