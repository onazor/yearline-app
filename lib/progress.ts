// all progress rules live here as plain functions, with no database or screen code

export type Period = "week" | "month" | "quarter";
export type Target = { startDate: string; amount: number };
export type Log = { date: string; amount: number };
export type Step = { id: number; parentId: number | null; plannedQuarter: number | null; dueDate: string | null; doneDate: string | null; droppedDate: string | null };
export type PeriodResult = { start: string; end: string; month: number; quarter: number; total: number; target: number; met: boolean; logCount: number };
export type Status = "on track" | "behind";

// dates

// set TODAY=2027-01-15 to try the app on another day
export function today(now = new Date()) {
  return process.env.TODAY || new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Manila" }).format(now);
}

export function addDays(date: string, days: number) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export const isDate = (text: string) => /^\d{4}-\d{2}-\d{2}$/.test(text) && !isNaN(Date.parse(text)) && addDays(text, 0) === text;

export const yearOf = (date: string) => Number(date.slice(0, 4));
export const monthOf = (date: string) => Number(date.slice(5, 7));
export const quarterMonths = ["Jan to Mar", "Apr to Jun", "Jul to Sep", "Oct to Dec"];
export const quarterOf = (date: string) => Math.ceil(monthOf(date) / 3);

const firstOfMonth = (year: number, month: number) => `${year}-${String(month).padStart(2, "0")}-01`;

export function quarterEnd(year: number, quarter: number) {
  return addDays(quarter === 4 ? firstOfMonth(year + 1, 1) : firstOfMonth(year, quarter * 3 + 1), -1);
}

export function periodStart(date: string, period: Period) {
  if (period === "month") return firstOfMonth(yearOf(date), monthOf(date));
  if (period === "quarter") return firstOfMonth(yearOf(date), quarterOf(date) * 3 - 2);
  // getUTCDay is 0 on Sunday, so shift it to make Monday 0
  const daysSinceMonday = (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7;
  return addDays(date, -daysSinceMonday);
}

// 31 days after the first of a month is always in the next month, and 100 days does the same for quarters
export function nextPeriodStart(start: string, period: Period) {
  return periodStart(addDays(start, { week: 7, month: 31, quarter: 100 }[period]), period);
}

// a period belongs to the year of its first day, so a week belongs to the year of its Monday
export function periodStarts(year: number, period: Period) {
  let start = periodStart(`${year}-01-01`, period);
  if (yearOf(start) < year) start = nextPeriodStart(start, period);
  const starts = [];
  for (; yearOf(start) === year; start = nextPeriodStart(start, period)) starts.push(start);
  return starts;
}

// weekly goals accept logs until the Sunday of their last week, which can be in early January
export function logDateRange(year: number, period: Period) {
  return { from: `${year}-01-01`, to: addDays(nextPeriodStart(periodStarts(year, period).at(-1)!, period), -1) };
}

// the month a log is shown in, days before the first counted week are shown in January
export function logMonth(date: string, year: number, period: Period) {
  if (period !== "week") return monthOf(date);
  const monday = periodStart(date, "week");
  return yearOf(monday) < year ? 1 : monthOf(monday);
}

export const logQuarter = (date: string, year: number, period: Period) => Math.ceil(logMonth(date, year, period) / 3);

// repeating goals

// rounding to 2 decimals keeps centavos exact when amounts are added
const sum = (amounts: number[]) => Math.round(amounts.reduce((a, b) => a + b, 0) * 100) / 100;

export function targetOn(targets: Target[], date: string) {
  const started = targets.filter((t) => t.startDate <= date).sort((a, b) => a.startDate.localeCompare(b.startDate));
  return started.at(-1)?.amount ?? 0;
}

// the newest target that is not 0, used when a goal is resumed or brought to a new year
export const lastTarget = (targets: Target[]) => targets.filter((t) => t.amount > 0).sort((a, b) => a.startDate.localeCompare(b.startDate)).at(-1);

// a target for the whole year is saved as an even share for each period, so 6 books a year is 0.5 a month
export const isYearly = (targets: Target[]) => !Number.isInteger(lastTarget(targets)?.amount ?? 0);

// the few useful days a target can start on, with the usual one first
export function startOptions(year: number, period: Period, today: string) {
  const starts = periodStarts(year, period);
  const wholeYear = { start: starts[0], name: "The whole year" };
  const quarters = [2, 3, 4].map((q) => ({ start: starts.find((s) => quarterOf(s) === q)!, name: `Start of Q${q}` })).filter((o) => o.start > today);
  const current = starts.findLast((s) => s <= today);
  if (!current || today > logDateRange(year, period).to) return [wholeYear, ...quarters];
  const next = starts.find((s) => s > today);
  const options = [{ start: current, name: `This ${period}` }, ...(next ? [{ start: next, name: `Next ${period}` }] : []), ...quarters, wholeYear];
  return options.filter((o, i) => options.findIndex((other) => other.start === o.start) === i);
}

// pausing sets the target to 0 from the next period, or returns null when no period with a target has started
export function pauseTargets(year: number, period: Period, targets: Target[], today: string) {
  const next = periodStarts(year, period).find((start) => start > today);
  if (!next) return targets;
  const started = targets.filter((t) => t.startDate < next);
  return lastTarget(started) ? [...started, { startDate: next, amount: 0 }] : null;
}

// resuming brings the old target back from the current period
export function resumeTargets(year: number, period: Period, targets: Target[], today: string) {
  if (today > logDateRange(year, period).to) return targets;
  const starts = periodStarts(year, period);
  const current = starts.findLast((start) => start <= today) ?? starts[0];
  const kept = targets.filter((t) => t.amount > 0 || t.startDate < current);
  const old = lastTarget(kept.filter((t) => t.startDate < current));
  return old && targetOn(kept, current) === 0 ? [...kept, { startDate: current, amount: old.amount }] : kept;
}

// 12 times 1/12 can be 0.9999999 on a computer, so add a little before rounding down
export const wholePart = (n: number) => Math.floor(n + 1e-6);

// one result for each period of the year, logs outside those periods are not counted. The days before the first Monday are a short week, which counts for the year but has no target
export function periodResults(year: number, period: Period, targets: Target[], logs: Log[]): PeriodResult[] {
  let planned = 0;
  const starts = periodStarts(year, period);
  const newYear = `${year}-01-01`;
  return [...(starts[0] > newYear ? [newYear] : []), ...starts].map((start) => {
    const end = addDays(nextPeriodStart(start, period), -1);
    const periodLogs = logs.filter((l) => l.date >= start && l.date <= end);
    const total = sum(periodLogs.map((l) => l.amount));
    // nobody reads half a book, so 0.5 a month becomes 0, 1, 0, 1, and the year still adds up to 6
    const before = wholePart(planned);
    planned += start < starts[0] ? 0 : targetOn(targets, start);
    const target = wholePart(planned) - before;
    return { start, end, month: monthOf(start), quarter: quarterOf(start), total, target, met: target > 0 && total >= target, logCount: periodLogs.length };
  });
}

// works for a month, a quarter, or the full year: filter the results first, then add them up
export function addUp(results: PeriodResult[]) {
  const withTarget = results.filter((r) => r.target > 0);
  return {
    total: sum(results.map((r) => r.total)),
    target: sum(results.map((r) => r.target)),
    periodsMet: withTarget.filter((r) => r.met).length,
    periods: withTarget.length,
    logCount: results.reduce((count, r) => count + r.logCount, 0),
  };
}

// one result for each quarter, where the target is what is finished in it plus what is still planned for it
export function planResults(results: PeriodResult[], steps: Step[], targets: Target[]): PeriodResult[] {
  return [1, 2, 3, 4].map((quarter) => {
    const inQuarter = results.filter((r) => r.quarter === quarter);
    const { total, logCount } = addUp(inQuarter);
    const { start, month } = inQuarter[0];
    const { start: lastStart, end } = inQuarter.at(-1)!;
    // nothing is expected in a quarter where the goal is paused
    const open = targetOn(targets, lastStart) ? topSteps(steps).filter((s) => !s.doneDate && s.plannedQuarter === quarter).length : 0;
    const target = sum([total, open]);
    return { start, end, month, quarter, total, target, met: target > 0 && total >= target, logCount };
  });
}

// a quarterly goal has no monthly target, so its months only show what was logged
export function monthSummary(results: PeriodResult[], logs: Log[], period: Period, month: number) {
  if (period !== "quarter") return addUp(results.filter((r) => r.month === month));
  const monthLogs = logs.filter((l) => monthOf(l.date) === month);
  return { total: sum(monthLogs.map((l) => l.amount)), target: 0, periodsMet: 0, periods: 0, logCount: monthLogs.length };
}

// how much is missing from the target of all finished periods, 0 means on track
export function behindBy(results: PeriodResult[], today: string) {
  const finished = addUp(results.filter((r) => r.end < today));
  if (finished.target === 0) return 0;
  // the current period can help, but spending savings now does not count as behind until the period ends
  const current = Math.max(0, addUp(results.filter((r) => r.end >= today)).total);
  return Math.max(0, sum([finished.target, -finished.total, -current]));
}

export const repeatingStatus = (results: PeriodResult[], today: string): Status => (behindBy(results, today) ? "behind" : "on track");

// steps goals

// dropped steps do not count
export const topSteps = <T extends Step>(steps: T[]) => steps.filter((s) => !s.parentId && !s.droppedDate);
export const subSteps = <T extends Step>(steps: T[], parentId: number) => steps.filter((s) => s.parentId === parentId && !s.droppedDate);

// 0 to 1, a step with sub-steps counts by the share of its sub-steps that are done
export function stepShare(step: Step, steps: Step[]) {
  const subs = subSteps(steps, step.id);
  return subs.length ? subs.filter((s) => s.doneDate).length / subs.length : step.doneDate ? 1 : 0;
}

// a step with sub-steps is done on the day its last sub-step was done
export function stepDoneDate(step: Step, steps: Step[]) {
  if (stepShare(step, steps) < 1) return null;
  const subs = subSteps(steps, step.id);
  return subs.length ? subs.map((s) => s.doneDate!).sort().at(-1)! : step.doneDate;
}

// the planned quarter, or else the quarter it was done or is due, or null when there is no plan yet
export function stepQuarter(step: Step, steps: Step[], year: number) {
  if (step.plannedQuarter) return step.plannedQuarter;
  const date = stepDoneDate(step, steps) ?? step.dueDate;
  return date && yearOf(date) === year ? quarterOf(date) : null;
}

export function stepsProgress(steps: Step[]) {
  const shares = topSteps(steps).map((s) => stepShare(s, steps));
  return { done: shares.filter((s) => s === 1).length, total: shares.length, share: shares.length ? shares.reduce((a, b) => a + b, 0) / shares.length : 0 };
}

// the day the last step was done, or null while a step is open
export function finishedDate(steps: Step[]) {
  const dates = topSteps(steps).map((s) => stepDoneDate(s, steps));
  return dates.length && dates.every((d) => d) ? dates.toSorted().at(-1)! : null;
}

// finishBy is the quarter in which the whole goal should be finished, so its steps must be done by then too
export function isStepBehind(step: Step, steps: Step[], year: number, today: string, finishBy: number | null = null) {
  if (step.droppedDate || stepShare(step, steps) === 1) return false;
  return (!!step.dueDate && step.dueDate < today) || (!!step.plannedQuarter && quarterEnd(year, step.plannedQuarter) < today) || (!!finishBy && !step.parentId && quarterEnd(year, finishBy) < today);
}

// steps to show on Home: behind, planned for this quarter, or due within 14 days
export function isStepUpcoming(step: Step, steps: Step[], year: number, today: string, finishBy: number | null = null) {
  if (step.droppedDate || stepShare(step, steps) === 1) return false;
  const plannedNow = yearOf(today) === year && (step.plannedQuarter ?? (step.parentId ? null : finishBy)) === quarterOf(today);
  return plannedNow || isStepBehind(step, steps, year, today, finishBy) || (!!step.dueDate && step.dueDate <= addDays(today, 14));
}

// unfinished steps to look at in a monthly review: planned for or due by that quarter, or already behind
export function isStepToReview(step: Step, steps: Step[], year: number, quarter: number, today: string, finishBy: number | null = null) {
  if (step.droppedDate || stepShare(step, steps) === 1) return false;
  const planned = stepQuarter(step, steps, year) ?? finishBy;
  return (!!planned && planned <= quarter) || isStepBehind(step, steps, year, today, finishBy);
}

export function stepsStatus(steps: Step[], year: number, today: string, finishBy: number | null = null): Status {
  const counted = topSteps(steps).flatMap((s) => [s, ...subSteps(steps, s.id)]);
  return counted.some((s) => isStepBehind(s, steps, year, today, finishBy)) ? "behind" : "on track";
}
