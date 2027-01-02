import { afterEach, describe, expect, test, vi } from "vitest";
import { addUp, behindBy, finishedDate, isDate, isStepToReview, isStepUpcoming, isYearly, logDateRange, logMonth, logQuarter, monthSummary, nextPeriodStart, pauseTargets, periodResults, periodStart, periodStarts, planResults, quarterEnd, repeatingStatus, resumeTargets, startOptions, stepQuarter, stepsProgress, stepsStatus, targetOn, today, type Log, type Step } from "../lib/progress.ts";

const from = (amount: number, startDate = "2027-01-01") => ({ startDate, amount });
const log = (date: string, amount = 1): Log => ({ date, amount });
const step = (id: number, values: Partial<Step> = {}): Step => ({ id, parentId: null, plannedQuarter: null, dueDate: null, doneDate: null, droppedDate: null, ...values });
const januaryRuns = Array.from({ length: 12 }, (_, i) => log(`2027-01-${String(i + 1).padStart(2, "0")}`));
const inQuarter = (results: ReturnType<typeof periodResults>, q: number) => addUp(results.filter((r) => r.quarter === q));

describe("dates", () => {
  afterEach(() => vi.unstubAllEnvs());

  test("today uses Manila time", () => {
    vi.stubEnv("TODAY", "");
    expect(today(new Date("2026-12-31T15:59:00Z"))).toBe("2026-12-31");
    expect(today(new Date("2026-12-31T16:00:00Z"))).toBe("2027-01-01");
  });

  test("TODAY replaces the real date", () => {
    vi.stubEnv("TODAY", "2027-01-15");
    expect(today()).toBe("2027-01-15");
  });

  test("only real dates are accepted", () => {
    expect(["2027-01-15", "2028-02-29"].every(isDate)).toBe(true);
    expect(["", "2027-02-29", "2027-13-01", "2027-1-5", "tomorrow"].some(isDate)).toBe(false);
  });

  test("a log is shown in the quarter of its period", () => {
    expect(logQuarter("2027-01-02", 2027, "week")).toBe(1);
    expect(logQuarter("2027-04-01", 2027, "week")).toBe(1);
    expect(logQuarter("2027-04-01", 2027, "month")).toBe(2);
    expect(logQuarter("2028-01-02", 2027, "week")).toBe(4);
  });

  test("a log is shown in the month of its week", () => {
    expect(logMonth("2027-01-02", 2027, "week")).toBe(1);
    expect(logMonth("2027-04-01", 2027, "week")).toBe(3);
    expect(logMonth("2027-04-01", 2027, "quarter")).toBe(4);
  });

  test("weeks start on Monday", () => {
    expect(periodStart("2027-01-04", "week")).toBe("2027-01-04");
    expect(periodStart("2027-01-10", "week")).toBe("2027-01-04");
    expect(periodStart("2027-01-03", "week")).toBe("2026-12-28");
  });

  test("months and quarters move to the next one, also across a year", () => {
    expect(nextPeriodStart("2028-02-01", "month")).toBe("2028-03-01");
    expect(nextPeriodStart("2027-12-01", "month")).toBe("2028-01-01");
    expect(nextPeriodStart("2027-10-01", "quarter")).toBe("2028-01-01");
    expect(quarterEnd(2027, 1)).toBe("2027-03-31");
    expect(quarterEnd(2027, 4)).toBe("2027-12-31");
  });

  test("every year has 12 months and 4 quarters, and its weeks start on Mondays of that year", () => {
    for (let year = 2024; year <= 2040; year++) {
      expect(periodStarts(year, "month")).toHaveLength(12);
      expect(periodStarts(year, "quarter")).toHaveLength(4);
      const weeks = periodStarts(year, "week");
      expect([52, 53]).toContain(weeks.length);
      expect(weeks.every((w) => w.startsWith(`${year}`) && new Date(w).getUTCDay() === 1)).toBe(true);
    }
    expect(periodStarts(2027, "week")[0]).toBe("2027-01-04");
    expect(periodStarts(2027, "week").at(-1)).toBe("2027-12-27");
  });

  test("only weekly goals accept logs after December 31", () => {
    expect(logDateRange(2027, "week")).toEqual({ from: "2027-01-01", to: "2028-01-02" });
    expect(logDateRange(2027, "month")).toEqual({ from: "2027-01-01", to: "2027-12-31" });
  });
});

describe("repeating goals", () => {
  test("12 runs in January", () => {
    const results = periodResults(2027, "month", [from(12)], januaryRuns);
    expect(results[0]).toMatchObject({ total: 12, target: 12, met: true });
    expect(inQuarter(results, 1)).toMatchObject({ total: 12, target: 36 });
    expect(addUp(results)).toMatchObject({ total: 12, target: 144, periodsMet: 1, periods: 12 });
  });

  test("savings with a negative month", () => {
    const results = periodResults(2027, "month", [from(20000)], [log("2027-01-31", 25000), log("2027-02-10", -7000), log("2027-03-05", 10000)]);
    expect(inQuarter(results, 1)).toMatchObject({ total: 28000, target: 60000, periodsMet: 1, periods: 3 });
  });

  test("a new target does not change past results", () => {
    const before = periodResults(2027, "month", [from(12)], januaryRuns);
    const after = periodResults(2027, "month", [from(8, "2027-04-01"), from(12)], januaryRuns);
    expect(after.slice(0, 3)).toEqual(before.slice(0, 3));
    expect(after[3].target).toBe(8);
    expect(addUp(after).target).toBe(108);
  });

  test("there is no target before the first target row", () => {
    expect(targetOn([from(12, "2027-07-01")], "2027-06-30")).toBe(0);
    expect(addUp(periodResults(2027, "month", [from(12, "2027-07-01")], []))).toMatchObject({ target: 72, periods: 6 });
  });

  test("paused periods have a target of 0 and are not missed", () => {
    const results = periodResults(2027, "month", [from(12), from(0, "2027-02-01"), from(12, "2027-04-01")], januaryRuns);
    expect(inQuarter(results, 1)).toMatchObject({ target: 12, periodsMet: 1, periods: 1 });
    expect(repeatingStatus(results, "2027-04-10")).toBe("on track");
  });

  test("pausing removes the target from the next period, and resuming brings it back", () => {
    const paused = pauseTargets(2027, "month", [from(12), from(15, "2027-09-01")], "2027-03-10")!;
    expect(paused).toEqual([from(12), from(0, "2027-04-01")]);
    const resumed = resumeTargets(2027, "month", paused, "2027-06-20");
    expect(resumed).toEqual([from(12), from(0, "2027-04-01"), from(12, "2027-06-01")]);
    expect(addUp(periodResults(2027, "month", resumed, []))).toMatchObject({ target: 120, periods: 10 });
  });

  test("resuming in the same period undoes the pause", () => {
    const paused = pauseTargets(2027, "week", [from(4)], "2027-03-10")!;
    expect(resumeTargets(2027, "week", paused, "2027-03-11")).toEqual([from(4)]);
  });

  test("a goal that has not started cannot be paused, and a past year does not change", () => {
    expect(pauseTargets(2027, "month", [from(12)], "2026-12-25")).toBe(null);
    expect(pauseTargets(2027, "month", [from(12)], "2028-02-01")).toEqual([from(12)]);
    expect(resumeTargets(2027, "month", [from(12), from(0, "2027-05-01")], "2028-02-01")).toEqual([from(12), from(0, "2027-05-01")]);
  });

  test("weekly logs count in the week, month, and quarter of the Monday", () => {
    const results = periodResults(2027, "week", [from(4)], [log("2027-01-01"), log("2027-01-03"), log("2027-01-04"), log("2027-04-01")]);
    // January 1 to 3 is a short week without a target
    expect(results[0]).toMatchObject({ start: "2027-01-01", end: "2027-01-03", total: 2, target: 0, met: false });
    expect(addUp(results)).toMatchObject({ total: 4, periods: 52 });
    expect(inQuarter(results, 1).total).toBe(4);
    expect(periodResults(2024, "week", [from(4)], [])[0].start).toBe("2024-01-01");
    expect(results.find((r) => r.start === "2027-03-29")).toMatchObject({ month: 3, quarter: 1, total: 1 });
    expect(addUp(results).target).toBe(52 * 4);
  });

  test("the last week of 2027 can be met, and its logs stay out of 2028", () => {
    const week = ["2027-12-27", "2027-12-28", "2027-12-29", "2027-12-30", "2027-12-31", "2028-01-01", "2028-01-02"].map((d) => log(d));
    expect(periodResults(2027, "week", [from(7)], week).at(-1)).toMatchObject({ total: 7, met: true });
    for (const period of ["week", "month", "quarter"] as const) expect(addUp(periodResults(2028, period, [from(7)], [log("2027-12-31")])).total).toBe(0);
  });

  test("months add up their weeks, and months of a quarterly goal have no target", () => {
    const weekLogs = [log("2027-01-02"), log("2027-01-05"), log("2027-02-01")];
    const weeks = periodResults(2027, "week", [from(4)], weekLogs);
    expect(monthSummary(weeks, weekLogs, "week", 1)).toEqual({ total: 2, target: 16, periodsMet: 0, periods: 4, logCount: 2 });
    const hikes = [log("2027-02-10"), log("2027-02-20"), log("2027-03-05")];
    const quarters = periodResults(2027, "quarter", [from(2)], hikes);
    expect(monthSummary(quarters, hikes, "quarter", 2)).toMatchObject({ total: 2, target: 0, logCount: 2 });
  });

  test("no entries is different from a total of 0", () => {
    const results = periodResults(2027, "month", [from(20000)], [log("2027-01-05", 500), log("2027-01-06", -500)]);
    expect(results[0]).toMatchObject({ total: 0, logCount: 2 });
    expect(results[1]).toMatchObject({ total: 0, logCount: 0 });
  });

  test("centavos add up exactly", () => {
    expect(periodResults(2027, "month", [from(1)], [log("2027-01-05", 0.1), log("2027-01-06", 0.7), log("2027-01-07", 0.2)])[0]).toMatchObject({ total: 1, met: true });
  });

  test("the current period is not behind until it ends", () => {
    const results = periodResults(2027, "month", [from(12)], []);
    expect(repeatingStatus(results, "2027-01-31")).toBe("on track");
    expect(repeatingStatus(results, "2027-02-01")).toBe("behind");
    expect(behindBy(results, "2027-01-31")).toBe(0);
    expect(behindBy(results, "2027-02-01")).toBe(addUp(results.slice(0, 1)).target - results[0].total);
  });

  test("6 books a year needs one book after every two months", () => {
    const results = periodResults(2027, "month", [from(0.5)], []);
    expect(addUp(results).target).toBe(6);
    expect([1, 2, 3, 4].map((q) => addUp(results.filter((r) => r.quarter === q)).target)).toEqual([1, 2, 1, 2]);
    for (let total = 1; total <= 50; total++) for (const [period, count] of [["month", 12], ["quarter", 4], ["week", 52]] as const) expect(addUp(periodResults(2027, period, [from(total / count)], [])).target).toBe(total);
    expect(isYearly([from(0.5)])).toBe(true);
    expect(isYearly([from(12)])).toBe(false);
    expect(behindBy(results, "2027-02-10")).toBe(0);
    expect(behindBy(results, "2027-03-01")).toBe(1);
    expect(behindBy(results, "2027-04-01")).toBe(1);
  });

  test("a target can start on a few useful days, not on every week", () => {
    const names = (today: string, period: "week" | "month" | "quarter" = "week") => startOptions(2027, period, today).map((o) => `${o.name} ${o.start}`);
    expect(names("2026-12-27")).toEqual(["The whole year 2027-01-04", "Start of Q2 2027-04-05", "Start of Q3 2027-07-05", "Start of Q4 2027-10-04"]);
    expect(names("2027-07-14")).toEqual(["This week 2027-07-12", "Next week 2027-07-19", "Start of Q4 2027-10-04", "The whole year 2027-01-04"]);
    expect(names("2027-02-10", "quarter")).toEqual(["This quarter 2027-01-01", "Next quarter 2027-04-01", "Start of Q3 2027-07-01", "Start of Q4 2027-10-01"]);
    expect(names("2028-05-01")).toEqual(["The whole year 2027-01-04"]);
  });

  test("a list with a yearly target follows the plan of each quarter", () => {
    const books = [step(1, { plannedQuarter: 1 }), step(2, { plannedQuarter: 2 }), step(3, { plannedQuarter: 3 }), step(4, { plannedQuarter: 3 }), step(5), step(6, { plannedQuarter: 4, droppedDate: "2027-01-05" })];
    const plan = (steps: Step[], logs: Log[] = [], targets = [from(0.5)]) => planResults(periodResults(2027, "month", targets, logs), steps, targets);
    expect(plan(books).map((r) => r.target)).toEqual([1, 1, 2, 0]);
    expect(repeatingStatus(plan(books), "2027-03-31")).toBe("on track");
    expect(repeatingStatus(plan(books), "2027-04-01")).toBe("behind");

    // a book for Q3 that is read in February counts in Q1
    const read = books.map((s) => (s.id === 3 ? { ...s, doneDate: "2027-02-10" } : s));
    expect(plan(read, [log("2027-02-10")]).map((r) => [r.total, r.target])).toEqual([[1, 2], [0, 1], [0, 1], [0, 0]]);

    // nothing is expected while the goal is paused
    expect(plan(books, [], [from(0.5), from(0, "2027-04-01")]).map((r) => r.target)).toEqual([1, 0, 0, 0]);
  });

  test("runs this month can make up for last month", () => {
    const results = periodResults(2027, "month", [from(12)], [log("2027-01-10", 8), log("2027-02-03", 4)]);
    expect(repeatingStatus(results, "2027-02-05")).toBe("on track");
  });

  test("spending savings this month is not behind yet", () => {
    const results = periodResults(2027, "month", [from(20000)], [log("2027-01-10", 20000), log("2027-02-03", -7000)]);
    expect(repeatingStatus(results, "2027-02-05")).toBe("on track");
    expect(repeatingStatus(results, "2027-03-01")).toBe("behind");
  });
});

describe("steps goals", () => {
  const done = "2027-02-10";

  test("each top step counts equally, and sub-steps count by share", () => {
    const steps = [step(1), step(2, { doneDate: done }), step(3, { parentId: 1, doneDate: done }), step(4, { parentId: 1 })];
    expect(stepsProgress(steps)).toEqual({ done: 1, total: 2, share: 0.75 });
  });

  test("a step is done when all its sub-steps are done", () => {
    const steps = [step(1), step(2, { parentId: 1, doneDate: done }), step(3, { parentId: 1, doneDate: "2027-05-01" })];
    expect(stepsProgress(steps)).toEqual({ done: 1, total: 1, share: 1 });
    expect(stepQuarter(steps[0], steps, 2027)).toBe(2);
  });

  test("dropped steps and sub-steps do not count", () => {
    const steps = [step(1, { doneDate: done }), step(2, { droppedDate: done, dueDate: "2027-01-05" }), step(3), step(4, { parentId: 3, doneDate: done }), step(5, { parentId: 3, droppedDate: done })];
    expect(stepsProgress(steps)).toEqual({ done: 2, total: 2, share: 1 });
    expect(stepsStatus(steps, 2027, "2027-12-31")).toBe("on track");
  });

  test("a goal with no steps has no progress", () => {
    expect(stepsProgress([])).toEqual({ done: 0, total: 0, share: 0 });
  });

  test("the planned quarter comes first, then the done date, then the due date", () => {
    const quarter = (values: Partial<Step>) => stepQuarter(step(1, values), [], 2027);
    expect(quarter({ plannedQuarter: 3, doneDate: done })).toBe(3);
    expect(quarter({ dueDate: "2027-08-01", doneDate: done })).toBe(1);
    expect(quarter({ dueDate: "2027-08-01" })).toBe(3);
    expect(quarter({ dueDate: "2028-01-05" })).toBe(null);
    expect(quarter({})).toBe(null);
  });

  test("behind only after the due date or the planned quarter", () => {
    expect(stepsStatus([step(1, { dueDate: "2027-03-10" })], 2027, "2027-03-10")).toBe("on track");
    expect(stepsStatus([step(1, { dueDate: "2027-03-10" })], 2027, "2027-03-11")).toBe("behind");
    expect(stepsStatus([step(1, { plannedQuarter: 1 })], 2027, "2027-03-31")).toBe("on track");
    expect(stepsStatus([step(1, { plannedQuarter: 1 })], 2027, "2027-04-01")).toBe("behind");
    expect(stepsStatus([step(1, { plannedQuarter: 1, doneDate: done })], 2027, "2027-04-01")).toBe("on track");
    expect(stepsStatus([step(1)], 2027, "2027-12-31")).toBe("on track");
  });

  test("a goal to finish by Q2 needs all its steps by June 30", () => {
    expect(stepsStatus([step(1)], 2027, "2027-06-30", 2)).toBe("on track");
    expect(stepsStatus([step(1)], 2027, "2027-07-01", 2)).toBe("behind");
    expect(stepsStatus([step(1, { plannedQuarter: 3 })], 2027, "2027-07-01", 2)).toBe("behind");
    expect(stepsStatus([step(1, { doneDate: "2027-05-01" })], 2027, "2027-07-01", 2)).toBe("on track");
    expect(isStepUpcoming(step(1), [], 2027, "2027-04-01", 2)).toBe(true);
    expect(isStepUpcoming(step(1), [], 2027, "2027-03-31", 2)).toBe(false);
    expect(isStepToReview(step(1), [], 2027, 2, "2027-06-30", 2)).toBe(true);
    expect(finishedDate([step(1, { doneDate: "2027-02-01" }), step(2, { doneDate: "2027-05-01" })])).toBe("2027-05-01");
    expect(finishedDate([step(1, { doneDate: "2027-02-01" }), step(2)])).toBeNull();
    expect(finishedDate([])).toBeNull();
  });

  test("Home shows steps that are behind, planned for this quarter, or due within 14 days", () => {
    const upcoming = (values: Partial<Step>, today = "2027-04-10") => isStepUpcoming(step(1, values), [], 2027, today);
    expect(upcoming({ plannedQuarter: 2 })).toBe(true);
    expect(upcoming({ plannedQuarter: 1 })).toBe(true);
    expect(upcoming({ plannedQuarter: 3 })).toBe(false);
    expect(upcoming({ dueDate: "2027-04-24" })).toBe(true);
    expect(upcoming({ dueDate: "2027-04-25" })).toBe(false);
    expect(upcoming({ plannedQuarter: 2, doneDate: done })).toBe(false);
    expect(upcoming({ plannedQuarter: 2, droppedDate: done })).toBe(false);
    expect(upcoming({ plannedQuarter: 4 }, "2026-12-25")).toBe(false);
    expect(upcoming({})).toBe(false);
  });

  test("a review lists unfinished steps up to its quarter", () => {
    const review = (values: Partial<Step>) => isStepToReview(step(1, values), [], 2027, 2, "2027-06-30");
    expect(review({ plannedQuarter: 1 })).toBe(true);
    expect(review({ plannedQuarter: 2 })).toBe(true);
    expect(review({ dueDate: "2027-05-05" })).toBe(true);
    expect(review({ plannedQuarter: 3 })).toBe(false);
    expect(review({ plannedQuarter: 1, doneDate: done })).toBe(false);
    expect(review({})).toBe(false);
  });

  test("an overdue sub-step makes the goal behind", () => {
    expect(stepsStatus([step(1), step(2, { parentId: 1, dueDate: "2027-03-10" })], 2027, "2027-03-11")).toBe("behind");
  });
});
