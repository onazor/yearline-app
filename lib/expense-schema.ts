import { index, integer, real, sqliteTable, text, unique } from "drizzle-orm/sqlite-core";

// expenses have their own database, separate from the goals

export const tagColors = ["plain", "gray", "brown", "orange", "yellow", "green", "blue", "purple", "pink", "red"] as const;

export const expenseCategories = sqliteTable("categories", {
  id: integer("id").primaryKey(),
  name: text("name").notNull().unique(),
  color: text("color", { enum: tagColors }).notNull(),
  // a name from lib/category-icons.ts
  icon: text("icon").notNull().default("Label"),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const expenses = sqliteTable("expenses", {
  id: integer("id").primaryKey(),
  // YYYY-MM-DD, empty only for a few old rows from Notion that never had a date
  date: text("date"),
  name: text("name").notNull(),
  amount: real("amount").notNull(),
  categoryId: integer("category_id").notNull().references(() => expenseCategories.id),
}, (t) => [index("expenses_date").on(t.date), index("expenses_category").on(t.categoryId)]);

// a monthly limit applies from its month (YYYY-MM) until the next limit of the same category
export const limits = sqliteTable("limits", {
  id: integer("id").primaryKey(),
  categoryId: integer("category_id").notNull().references(() => expenseCategories.id, { onDelete: "cascade" }),
  month: text("month").notNull(),
  amount: real("amount").notNull(),
}, (t) => [unique("limits_category_month").on(t.categoryId, t.month)]);

// what kind of work the money came from, such as Part-time. The first ones are added by the migration
export const incomeCategories = sqliteTable("income_categories", {
  id: integer("id").primaryKey(),
  name: text("name").notNull().unique(),
  color: text("color", { enum: tagColors }).notNull(),
  icon: text("icon").notNull().default("Label"),
  sortOrder: integer("sort_order").notNull().default(0),
});

// the same columns as expenses, so the same queries and table work for both. The name is the work, such as an employer
export const income = sqliteTable("income", {
  id: integer("id").primaryKey(),
  date: text("date").notNull(),
  name: text("name").notNull(),
  amount: real("amount").notNull(),
  categoryId: integer("category_id").notNull().references(() => incomeCategories.id),
}, (t) => [index("income_date").on(t.date), index("income_category").on(t.categoryId)]);
