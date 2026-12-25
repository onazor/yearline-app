"use server";

import { and, asc, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { fullDate } from "@/lib/format";
import { isDate, logDateRange, today } from "@/lib/progress";
import { goals, logs, steps } from "@/lib/schema";

// each action returns a message when something is wrong with the input

const text = (form: FormData, name: string) => String(form.get(name) ?? "").trim();

// the +1 button sends an empty form, so the amount defaults to 1 and the date to today
export async function saveLog(goalId: number, logId: number | null, form: FormData): Promise<{ id: number } | { error: string }> {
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
  if (link && !/^https?:\/\//i.test(link)) return { error: "The link must start with http:// or https://." };

  const values = { goalId, date, amount, note: text(form, "note"), link };
  const [saved] = logId ? await db.update(logs).set(values).where(and(eq(logs.id, logId), eq(logs.goalId, goalId))).returning() : await db.insert(logs).values(values).returning();
  if (!saved) return { error: "This log was already deleted." };
  revalidatePath("/", "layout");
  return { id: saved.id };
}

export async function deleteLog(id: number) {
  await db.delete(logs).where(eq(logs.id, id));
  revalidatePath("/", "layout");
}

export async function addStep(goalId: number, parentId: number | null, form: FormData) {
  const title = text(form, "title");
  if (!title) return "Enter a title.";
  if (parentId) {
    const [parent] = await db.select().from(steps).where(eq(steps.id, parentId));
    if (!parent || parent.goalId !== goalId || parent.parentId) return "Sub-steps can only be added to a top-level step.";
  }
  const sortOrder = await db.$count(steps, eq(steps.goalId, goalId));
  await db.insert(steps).values({ goalId, parentId, title, sortOrder });
  revalidatePath("/", "layout");
}

export async function saveStep(id: number, form: FormData) {
  const title = text(form, "title");
  const dueDate = text(form, "dueDate") || null;
  const doneDate = text(form, "doneDate") || null;
  if (!title) return "Enter a title.";
  if ((dueDate && !isDate(dueDate)) || (doneDate && !isDate(doneDate))) return "Enter a valid date.";
  if (doneDate && doneDate > today()) return "The done date cannot be after today.";
  // the done date is only on the form when the step is already done
  await db.update(steps).set({ title, dueDate, ...(doneDate && { doneDate }) }).where(eq(steps.id, id));
  revalidatePath("/", "layout");
}

export async function setStepDone(id: number, done: boolean) {
  if (await db.$count(steps, and(eq(steps.parentId, id), isNull(steps.droppedDate)))) return "Tick the sub-steps instead.";
  await db.update(steps).set({ doneDate: done ? today() : null }).where(eq(steps.id, id));
  revalidatePath("/", "layout");
}

export async function setStepQuarter(id: number, quarter: number | null) {
  if (quarter && ![1, 2, 3, 4].includes(quarter)) return "Choose Q1 to Q4.";
  await db.update(steps).set({ plannedQuarter: quarter }).where(eq(steps.id, id));
  revalidatePath("/", "layout");
}

export async function setStepDropped(id: number, dropped: boolean) {
  await db.update(steps).set({ droppedDate: dropped ? today() : null }).where(eq(steps.id, id));
  revalidatePath("/", "layout");
}

// swaps a step with the one above or below it
export async function moveStep(id: number, by: -1 | 1) {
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
