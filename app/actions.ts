"use server";

import { and, asc, eq, gte, inArray, isNull, max, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { requireLogin } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDate, fullDate, parseAmount } from "@/lib/format";
import { countsDays, countsPlaces, findGoals } from "@/lib/goals";
import { readSource } from "@/lib/goal-source";
import { isDate, lastTarget, logDateRange, logQuarter, pauseTargets, periodStarts, resumeTargets, stepShare, subSteps, today, topSteps, type Period } from "@/lib/progress";
import { categories, goals, logs, reviews, steps, targets } from "@/lib/schema";

// each action returns a message when something is wrong with the input

const text = (form: FormData, name: string) => String(form.get(name) ?? "").trim();

const isLink = (link: string) => /^https?:\/\//i.test(link);
const linkError = "The link must start with http:// or https://.";

// the +1 button sends an empty form, so the amount defaults to 1 and the date to today
export async function saveLog(goalId: number, logId: number | null, form: FormData): Promise<{ id: number } | { error: string }> {
  await requireLogin();
  const [goal] = await db.select().from(goals).where(eq(goals.id, goalId));
  if (!goal?.period) return { error: "This goal does not use logs." };

  const date = text(form, "date") || today();
  const amount = form.has("amount") ? Number(text(form, "amount")) : 1;
  const link = text(form, "link");
  const { from, to } = logDateRange(goal.year, goal.period);
  if (!isDate(date)) return { error: "Enter a valid date." };
  if (date > today()) return { error: "The date cannot be after today." };
  if (date < from || date > to) return { error: `Choose a date from ${fullDate(from)} to ${fullDate(to)}.` };
  if (!amount || !Number.isFinite(amount)) return { error: "Enter an amount other than 0." };
  if (link && !isLink(link)) return { error: linkError };

  // "Log this" on an idea sends its id
  const ideaId = Number(form.get("stepId")) || null;
  if (ideaId && !(await db.$count(steps, and(eq(steps.id, ideaId), eq(steps.goalId, goalId), isNull(steps.doneDate))))) return { error: "This idea was already logged or deleted." };

  // a second log on the same day would count as another day
  if (countsDays(goal.unit) && (await db.$count(logs, and(eq(logs.goalId, goalId), eq(logs.date, date), logId ? ne(logs.id, logId) : undefined)))) return { error: `${formatDate(date)} already has a log. Edit that log to add more.` };

  // the form of a restaurant also has its name, location, and review, which are saved with the restaurant itself
  const place = countsPlaces(goal.unit) && form.has("title") ? { title: text(form, "title"), link, location: text(form, "location"), review: text(form, "review").replaceAll("\r\n", "\n") } : null;
  if (place && !place.title) return { error: "Enter a name." };
  const sortOrder = await db.$count(steps, eq(steps.goalId, goalId));

  const values = { date, amount, note: place?.title ?? text(form, "note"), link };
  const saved = await db.transaction(async (tx) => {
    const [log] = logId ? await tx.update(logs).set(values).where(and(eq(logs.id, logId), eq(logs.goalId, goalId))).returning() : await tx.insert(logs).values({ ...values, goalId, stepId: ideaId }).returning();
    if (log?.stepId) await tx.update(steps).set({ doneDate: date, ...place }).where(eq(steps.id, log.stepId));
    // a restaurant that was not on the list yet is added to it
    if (log && !log.stepId && place) {
      const [step] = await tx.insert(steps).values({ goalId, ...place, doneDate: date, plannedQuarter: logQuarter(date, goal.year, goal.period!), sortOrder }).returning();
      await tx.update(logs).set({ stepId: step.id }).where(eq(logs.id, log.id));
    }
    return log;
  });
  if (!saved) return { error: "This log was already deleted." };
  revalidatePath("/", "layout");
  return { id: saved.id };
}

// deleting the log of an idea makes the idea open again
export async function deleteLog(id: number) {
  await requireLogin();
  await db.transaction(async (tx) => {
    const [log] = await tx.delete(logs).where(eq(logs.id, id)).returning();
    if (log?.stepId) await tx.update(steps).set({ doneDate: null, link: log.link }).where(eq(steps.id, log.stepId));
  });
  revalidatePath("/", "layout");
}

// unticking a finished thing deletes its log and puts it back on the list, also when it was logged without an idea
export async function reopenLog(id: number) {
  await requireLogin();
  const [row] = await db.select().from(logs).innerJoin(goals, eq(logs.goalId, goals.id)).leftJoin(steps, eq(logs.stepId, steps.id)).where(eq(logs.id, id));
  if (!row) return;
  const { logs: log, goals: goal, steps: idea } = row;
  if (idea && log.note && log.note !== idea.title) return "This has a note that would be lost. Use Delete if you do not need the note.";
  if (!idea && log.note) {
    const sortOrder = await db.$count(steps, eq(steps.goalId, goal.id));
    await db.insert(steps).values({ goalId: goal.id, title: log.note, link: log.link, plannedQuarter: logQuarter(log.date, goal.year, goal.period!), sortOrder });
  }
  await deleteLog(id);
}

export async function addStep(goalId: number, parentId: number | null, form: FormData) {
  await requireLogin();
  const title = text(form, "title");
  const link = text(form, "link");
  if (!title) return "Enter a title.";
  if (link && !isLink(link)) return linkError;
  if (parentId) {
    const [parent] = await db.select().from(steps).where(eq(steps.id, parentId));
    if (!parent || parent.goalId !== goalId || parent.parentId) return "Sub-steps can only be added to a top-level step.";
  }
  // a step added on the tab of a quarter is planned for that quarter
  const plannedQuarter = Number(form.get("quarter")) || null;
  if (plannedQuarter && ![1, 2, 3, 4].includes(plannedQuarter)) return "Choose Q1 to Q4.";
  const sortOrder = await db.$count(steps, eq(steps.goalId, goalId));
  await db.insert(steps).values({ goalId, parentId, title, link, location: text(form, "location"), plannedQuarter, sortOrder });
  revalidatePath("/", "layout");
}

export async function saveStep(id: number, form: FormData) {
  await requireLogin();
  const title = text(form, "title");
  const dueDate = text(form, "dueDate") || null;
  const doneDate = text(form, "doneDate") || null;
  const link = text(form, "link");
  if (!title) return "Enter a title.";
  if (link && !isLink(link)) return linkError;
  if ((dueDate && !isDate(dueDate)) || (doneDate && !isDate(doneDate))) return "Enter a valid date.";
  if (doneDate && doneDate > today()) return "The done date cannot be after today.";
  const [step] = await db.select().from(steps).where(eq(steps.id, id));
  if (!step) return "This was already deleted.";
  // a new link gets a new picture, and a new description unless one was typed, and saving again looks once more when there was no picture
  const isNew = link !== step.link;
  const typed = text(form, "description").replaceAll("\r\n", "\n");
  const picture = text(form, "image");
  if (picture && picture !== step.image && !/^https:\/\//i.test(picture)) return "The picture address must start with https://.";
  const image = isNew && picture === step.image ? "" : picture;
  const idea = { link, image, description: isNew && typed === step.description ? "" : typed, previewLink: isNew || (!step.image && !image) ? "" : step.previewLink };
  // the done date is only on the form when the step is already done, and the link only for ideas
  await db.update(steps).set({ title, dueDate, ...(form.has("link") && idea), ...(form.has("location") && { location: text(form, "location") }), ...(doneDate && { doneDate }) }).where(eq(steps.id, id));
  revalidatePath("/", "layout");
}

export async function setStepDone(id: number, done: boolean) {
  await requireLogin();
  if (await db.$count(steps, and(eq(steps.parentId, id), isNull(steps.droppedDate)))) return "Tick the sub-steps instead.";
  await db.update(steps).set({ doneDate: done ? today() : null }).where(eq(steps.id, id));
  revalidatePath("/", "layout");
}

export async function setStepQuarter(id: number, quarter: number | null) {
  await requireLogin();
  if (quarter && ![1, 2, 3, 4].includes(quarter)) return "Choose Q1 to Q4.";
  await db.update(steps).set({ plannedQuarter: quarter }).where(eq(steps.id, id));
  revalidatePath("/", "layout");
}

export async function setFinishBy(goalId: number, quarter: number | null) {
  await requireLogin();
  if (quarter && ![1, 2, 3].includes(quarter)) return "Choose Q1 to Q4.";
  await db.update(goals).set({ finishBy: quarter }).where(and(eq(goals.id, goalId), eq(goals.type, "steps")));
  revalidatePath("/", "layout");
}

export async function setStepDropped(id: number, dropped: boolean) {
  await requireLogin();
  await db.update(steps).set({ droppedDate: dropped ? today() : null }).where(eq(steps.id, id));
  revalidatePath("/", "layout");
}

// swaps a step with the one above or below it
export async function moveStep(id: number, by: -1 | 1) {
  await requireLogin();
  const [step] = await db.select().from(steps).where(eq(steps.id, id));
  if (!step) return;
  const sameParent = step.parentId ? eq(steps.parentId, step.parentId) : isNull(steps.parentId);
  const list = await db.select().from(steps).where(and(eq(steps.goalId, step.goalId), sameParent, isNull(steps.droppedDate))).orderBy(asc(steps.sortOrder), asc(steps.id));
  const from = list.findIndex((s) => s.id === id);
  if (from < 0 || !list[from + by]) return;
  [list[from], list[from + by]] = [list[from + by], list[from]];
  await db.transaction(async (tx) => { for (const [i, s] of list.entries()) await tx.update(steps).set({ sortOrder: i }).where(eq(steps.id, s.id)); });
  revalidatePath("/", "layout");
}

const isCategory = (value: string): value is (typeof categories)[number] => categories.some((c) => c === value);
// food has no amounts in pesos
function sourceError(source: string | null, unit: string | null) {
  if (source && (!readSource(source) || source.length > 60)) return "Choose what to connect from the list.";
  if (source?.startsWith("food:") && unit === "PHP") return "The Food log counts days, so use a unit such as days.";
  if (source?.startsWith("savings:") && unit !== "PHP") return "Savings are in pesos, so use the unit PHP.";
}
const isPeriod = (value: string): value is Period => ["week", "month", "quarter"].includes(value);

export async function createGoal(form: FormData): Promise<{ id: number } | { error: string }> {
  await requireLogin();
  const year = Number(text(form, "year"));
  const title = text(form, "title");
  const category = text(form, "category");
  const type = text(form, "type");
  const unit = text(form, "unit");
  // a goal for the whole year is counted by month
  const forYear = text(form, "period") === "year";
  const period = forYear ? "month" : text(form, "period");
  const amount = parseAmount(text(form, "amount")) / (forYear ? 12 : 1);
  const startDate = text(form, "startDate");
  const finishBy = Number(text(form, "finishBy")) || null;
  if (!Number.isInteger(year) || year < 2000 || year > 2099) return { error: "Enter a year from 2000 to 2099." };
  if (!title) return { error: "Enter a title." };
  if (!isCategory(category)) return { error: "Choose a category." };
  if (type !== "repeating" && type !== "steps") return { error: "Choose a type." };
  if (type === "repeating" && !unit) return { error: "Enter a unit, such as runs." };
  if (type === "repeating" && !(amount > 0 && Number.isFinite(amount))) return { error: "Enter a target above 0." };
  if (type === "repeating" && (!isPeriod(period) || !periodStarts(year, period).includes(startDate))) return { error: "Choose when the target starts." };
  if (finishBy && ![1, 2, 3].includes(finishBy)) return { error: "Choose Q1 to Q4." };
  const source = type === "repeating" ? text(form, "source") || null : null;
  const badSource = sourceError(source, unit);
  if (badSource) return { error: badSource };

  const id = await db.transaction(async (tx) => {
    const [last] = await tx.select({ sortOrder: max(goals.sortOrder) }).from(goals).where(eq(goals.year, year));
    const [goal] = await tx.insert(goals).values({ year, title, category, type, notes: text(form, "notes"), sortOrder: (last.sortOrder ?? -1) + 1, ...(type === "repeating" ? { unit, period: period as Period, source } : { finishBy }) }).returning();
    if (type === "repeating") await tx.insert(targets).values({ goalId: goal.id, startDate, amount });
    return goal.id;
  });
  revalidatePath("/", "layout");
  return { id };
}

export async function updateGoal(id: number, form: FormData) {
  await requireLogin();
  const [goal] = await findGoals(eq(goals.id, id));
  if (!goal) return "This goal was already deleted.";
  const title = text(form, "title");
  const category = text(form, "category");
  const status = text(form, "status") as typeof goal.status;
  const unit = goal.period ? text(form, "unit") : null;
  if (!title) return "Enter a title.";
  if (!isCategory(category)) return "Choose a category.";
  if (!["active", "done", "paused", "dropped"].includes(status)) return "Choose a status.";
  if (goal.period && !unit) return "Enter a unit, such as runs.";

  const source = goal.period ? text(form, "source") || null : null;
  const badSource = sourceError(source, unit);
  if (badSource) return badSource;

  const rows = goal.targets.map(({ startDate, amount }) => ({ startDate, amount }));
  let newTargets: typeof rows | null = rows;
  if (goal.period && status === "paused" && goal.status !== "paused") newTargets = pauseTargets(goal.year, goal.period, rows, today());
  if (goal.period && status === "active" && goal.status === "paused") newTargets = resumeTargets(goal.year, goal.period, rows, today());
  if (!newTargets) return "This goal has not started yet, so it cannot be paused. You can drop it, or change when its target starts.";

  await db.transaction(async (tx) => {
    await tx.update(goals).set({ title, category, status, unit, source, notes: text(form, "notes") }).where(eq(goals.id, id));
    if (newTargets === rows) return;
    await tx.delete(targets).where(eq(targets.goalId, id));
    await tx.insert(targets).values(newTargets.map((t) => ({ ...t, goalId: id })));
  });
  revalidatePath("/", "layout");
}

export async function deleteGoal(id: number) {
  await requireLogin();
  if (await db.$count(logs, eq(logs.goalId, id))) return "This goal has logs. Set its status to Dropped instead, so you keep them.";
  await db.delete(goals).where(eq(goals.id, id));
  revalidatePath("/", "layout");
}

// a new target on the same start date replaces the old one
export async function saveTarget(goalId: number, form: FormData) {
  await requireLogin();
  const [goal] = await db.select().from(goals).where(eq(goals.id, goalId));
  if (!goal?.period) return "This goal does not use targets.";
  if (goal.status === "paused") return "This goal is paused. Set it to Active first.";
  const starts = periodStarts(goal.year, goal.period);
  const amount = parseAmount(text(form, "amount")) / (text(form, "per") === "year" ? starts.length : 1);
  const startDate = text(form, "startDate");
  if (!(amount > 0 && Number.isFinite(amount))) return "Enter a target above 0.";
  if (!starts.includes(startDate)) return "Choose when the target starts.";
  // the new target is used from then on, so it replaces the later ones, or all of them for the whole year
  await db.transaction(async (tx) => {
    await tx.delete(targets).where(and(eq(targets.goalId, goalId), startDate === starts[0] ? undefined : gte(targets.startDate, startDate)));
    await tx.insert(targets).values({ goalId, startDate, amount });
  });
  revalidatePath("/", "layout");
}

// one number for the whole year replaces all targets of the goal
export async function saveYearTarget(goalId: number, form: FormData) {
  await requireLogin();
  const [goal] = await db.select().from(goals).where(eq(goals.id, goalId));
  const total = parseAmount(text(form, "total"));
  if (!goal?.period) return "This goal does not use targets.";
  if (goal.status === "paused") return "This goal is paused. Set it to Active first.";
  if (!(Number.isInteger(total) && total > 0)) return "Enter a whole number, such as 6.";
  const starts = periodStarts(goal.year, goal.period);
  await db.transaction(async (tx) => {
    await tx.delete(targets).where(eq(targets.goalId, goalId));
    await tx.insert(targets).values({ goalId, startDate: starts[0], amount: total / starts.length });
  });
  revalidatePath("/", "layout");
}

export async function deleteTarget(id: number) {
  await requireLogin();
  const [target] = await db.select().from(targets).where(eq(targets.id, id));
  if (!target) return;
  if ((await db.$count(targets, eq(targets.goalId, target.goalId))) === 1) return "A goal needs at least one target.";
  await db.delete(targets).where(eq(targets.id, id));
  revalidatePath("/", "layout");
}

export async function saveReview(year: number, month: number, form: FormData) {
  await requireLogin();
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) return "This month does not exist.";
  const values = { wentWell: text(form, "wentWell"), gotInTheWay: text(form, "gotInTheWay"), toChange: text(form, "toChange") };
  await db.insert(reviews).values({ year, month, ...values }).onConflictDoUpdate({ target: [reviews.year, reviews.month], set: values });
  revalidatePath("/", "layout");
}

// copies the chosen goals from the year before, with their last target and unfinished steps, but not their logs
export async function bringForward(year: number, form: FormData) {
  await requireLogin();
  const ids = form.getAll("goal").map(Number);
  if (!ids.length) return "Choose at least one goal.";
  const chosen = await findGoals(and(eq(goals.year, year - 1), inArray(goals.id, ids))!);

  await db.transaction(async (tx) => {
    const existing = await tx.select().from(goals).where(eq(goals.year, year));
    let sortOrder = Math.max(-1, ...existing.map((g) => g.sortOrder));
    for (const goal of chosen.filter((g) => !existing.some((e) => e.title === g.title))) {
      const { category, title, type, unit, period, source, notes } = goal;
      const [copy] = await tx.insert(goals).values({ year, category, title, type, unit, period, source, notes, sortOrder: ++sortOrder }).returning();
      const target = lastTarget(goal.targets);
      if (target) await tx.insert(targets).values({ goalId: copy.id, startDate: `${year}-01-01`, amount: target.amount });
      // planned quarters and due dates belong to the old year, so they are left empty
      for (const [i, step] of topSteps(goal.steps).filter((s) => stepShare(s, goal.steps) < 1).entries()) {
        const [stepCopy] = await tx.insert(steps).values({ goalId: copy.id, title: step.title, link: step.link, image: step.image, description: step.description, previewLink: step.previewLink, location: step.location, sortOrder: i }).returning();
        const subs = subSteps(goal.steps, step.id).filter((s) => !s.doneDate);
        if (subs.length) await tx.insert(steps).values(subs.map((s, j) => ({ goalId: copy.id, parentId: stepCopy.id, title: s.title, sortOrder: j })));
      }
    }
  });
  revalidatePath("/", "layout");
}

// the theme is saved in a cookie, so each device can have its own, and no cookie means light
export async function saveTheme(theme: string) {
  await requireLogin();
  const store = await cookies();
  if (theme === "dark" || theme === "device") store.set("theme", theme, { maxAge: 60 * 60 * 24 * 365, sameSite: "lax", httpOnly: true });
  else store.delete("theme");
}
