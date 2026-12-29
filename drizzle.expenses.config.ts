import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "turso",
  schema: "./lib/expense-schema.ts",
  out: "./drizzle-expenses",
  dbCredentials: { url: process.env.EXPENSES_DATABASE_URL ?? "file:expenses.db", authToken: process.env.EXPENSES_DATABASE_AUTH_TOKEN },
});
