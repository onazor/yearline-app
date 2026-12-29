import { drizzle } from "drizzle-orm/libsql";
import * as schema from "./expense-schema.ts";

// a file on this computer, or the Turso database for expenses when its two settings are set
export const expensesDb = drizzle({ connection: { url: process.env.EXPENSES_DATABASE_URL ?? "file:expenses.db", authToken: process.env.EXPENSES_DATABASE_AUTH_TOKEN }, schema });
