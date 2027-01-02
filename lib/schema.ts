import { relations } from "drizzle-orm";
import { index, integer, real, sqliteTable, text, unique, type AnySQLiteColumn } from "drizzle-orm/sqlite-core";

export const categories = ["Learning", "Career", "Health", "Finance", "Relationship", "Personal"] as const;

// all dates are plain YYYY-MM-DD text in Asia/Manila time

export const goals = sqliteTable("goals", {
  id: integer("id").primaryKey(),
  year: integer("year").notNull(),
  category: text("category", { enum: categories }).notNull(),
  title: text("title").notNull(),
  type: text("type", { enum: ["repeating", "steps"] }).notNull(),
  // unit and period are only used by repeating goals
  unit: text("unit"),
  period: text("period", { enum: ["week", "month", "quarter"] }),
  // where a repeating goal counts from, such as "food:Fruit", see lib/goal-source.ts. Empty means its own logs
  source: text("source"),
  status: text("status", { enum: ["active", "done", "paused", "dropped"] }).notNull().default("active"),
  notes: text("notes").notNull().default(""),
  // the quarter in which a steps goal should be finished, or null for the end of the year
  finishBy: integer("finish_by"),
  sortOrder: integer("sort_order").notNull().default(0),
}, (t) => [index("goals_year").on(t.year)]);

// the newest row on or before a period's first day is that period's target, and 0 means no target
export const targets = sqliteTable("targets", {
  id: integer("id").primaryKey(),
  goalId: integer("goal_id").notNull().references(() => goals.id, { onDelete: "cascade" }),
  startDate: text("start_date").notNull(),
  amount: real("amount").notNull(),
}, (t) => [unique("targets_goal_start").on(t.goalId, t.startDate)]);

// steps of a steps goal, or ideas of a repeating goal
export const steps = sqliteTable("steps", {
  id: integer("id").primaryKey(),
  goalId: integer("goal_id").notNull().references(() => goals.id, { onDelete: "cascade" }),
  parentId: integer("parent_id").references((): AnySQLiteColumn => steps.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  // only ideas have a link, with the picture and description found there, and previewLink is the link that was looked up
  link: text("link").notNull().default(""),
  image: text("image").notNull().default(""),
  description: text("description").notNull().default(""),
  previewLink: text("preview_link").notNull().default(""),
  // only for restaurants, and the review is written after the visit
  location: text("location").notNull().default(""),
  review: text("review").notNull().default(""),
  plannedQuarter: integer("planned_quarter"),
  dueDate: text("due_date"),
  doneDate: text("done_date"),
  droppedDate: text("dropped_date"),
  sortOrder: integer("sort_order").notNull().default(0),
}, (t) => [index("steps_goal").on(t.goalId)]);

export const logs = sqliteTable("logs", {
  id: integer("id").primaryKey(),
  goalId: integer("goal_id").notNull().references(() => goals.id, { onDelete: "cascade" }),
  stepId: integer("step_id").references(() => steps.id, { onDelete: "set null" }),
  date: text("date").notNull(),
  amount: real("amount").notNull(),
  note: text("note").notNull().default(""),
  link: text("link").notNull().default(""),
}, (t) => [index("logs_goal_date").on(t.goalId, t.date)]);

export const reviews = sqliteTable("reviews", {
  id: integer("id").primaryKey(),
  year: integer("year").notNull(),
  month: integer("month").notNull(),
  wentWell: text("went_well").notNull().default(""),
  gotInTheWay: text("got_in_the_way").notNull().default(""),
  toChange: text("to_change").notNull().default(""),
}, (t) => [unique("reviews_year_month").on(t.year, t.month)]);

// one row per dish or drink. The meal is one of lib/food.ts or an own one, and items are names from lib/food.ts
export const foodEntries = sqliteTable("food_entries", {
  id: integer("id").primaryKey(),
  date: text("date").notNull(),
  meal: text("meal").notNull(),
  dish: text("dish").notNull(),
  // cups of rice
  rice: real("rice").notNull().default(0),
  items: text("items", { mode: "json" }).$type<string[]>().notNull(),
  note: text("note").notNull().default(""),
}, (t) => [index("food_entries_date").on(t.date)]);

// a weekly food target from a Monday on, and null means no target. A step waits until the target before it goes well
export const foodTargets = sqliteTable("food_targets", {
  id: integer("id").primaryKey(),
  habit: text("habit").notNull(),
  startDate: text("start_date").notNull(),
  amount: integer("amount"),
  isStep: integer("is_step", { mode: "boolean" }).notNull().default(false),
}, (t) => [unique("food_targets_habit_start").on(t.habit, t.startDate)]);

// a weekly habit that was added in the app, or the changed place of a ready one. A key such as "hidden:pork" is a word that was removed from the list of "What is in it". A ready habit has its name, item, rule, and unit in lib/food.ts
export const foodHabits = sqliteTable("food_habits", {
  key: text("key").primaryKey(),
  isFocus: integer("is_focus", { mode: "boolean" }).notNull(),
  name: text("name"),
  item: text("item"),
  rule: text("rule", { enum: ["at least", "at most"] }),
  unit: text("unit", { enum: ["days", "meals"] }),
});

// one row with the top of Home. The pictures are small JPEG files as base64 text, and the version changes their address
export const profile = sqliteTable("profile", {
  id: integer("id").primaryKey(),
  name: text("name").notNull().default(""),
  notes: text("notes").notNull().default(""),
  photo: text("photo"),
  cover: text("cover"),
  // which part of the cover shows, from 0 for its top to 100 for its bottom
  coverY: integer("cover_y").notNull().default(50),
  version: integer("version").notNull().default(1),
});

// one line of the career on Home. A job without an end date goes on, and an end date after today is a plan
export const jobs = sqliteTable("jobs", {
  id: integer("id").primaryKey(),
  title: text("title").notNull(),
  startDate: text("start_date").notNull(),
  endDate: text("end_date"),
});

export const goalRelations = relations(goals, ({ many }) => ({ targets: many(targets), steps: many(steps), logs: many(logs) }));
export const targetRelations = relations(targets, ({ one }) => ({ goal: one(goals, { fields: [targets.goalId], references: [goals.id] }) }));
export const stepRelations = relations(steps, ({ one }) => ({ goal: one(goals, { fields: [steps.goalId], references: [goals.id] }) }));
export const logRelations = relations(logs, ({ one }) => ({ goal: one(goals, { fields: [logs.goalId], references: [goals.id] }) }));
