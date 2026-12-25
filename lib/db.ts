import { drizzle } from "drizzle-orm/libsql";
import * as schema from "./schema.ts";

// a file on this computer, or the Turso database when DATABASE_URL and DATABASE_AUTH_TOKEN are set
export const db = drizzle({ connection: { url: process.env.DATABASE_URL ?? "file:yearline.db", authToken: process.env.DATABASE_AUTH_TOKEN }, schema });
