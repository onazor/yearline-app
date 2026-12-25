import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { eq, isNotNull } from "drizzle-orm";
import { drizzle } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";
import { afterAll, beforeAll, expect, test } from "vitest";
import * as schema from "../lib/schema.ts";
import { seed } from "../lib/seed.ts";

const { goals, logs, steps, targets } = schema;
const folder = mkdtempSync(join(tmpdir(), "yearline-"));
const db = drizzle(`file:${join(folder, "test.db")}`, { schema });
const counts = async () => [await db.$count(goals), await db.$count(targets), await db.$count(steps)];

beforeAll(() => migrate(db, { migrationsFolder: "drizzle" }));
afterAll(() => { db.$client.close(); rmSync(folder, { recursive: true }); });

test("running the seed twice adds the goals once", async () => {
  expect(await seed(db)).toBe(21);
  expect(await counts()).toEqual([21, 9, 80]);
  expect(await db.$count(steps, isNotNull(steps.parentId))).toBe(23);
  expect(await seed(db)).toBe(0);
  expect(await counts()).toEqual([21, 9, 80]);
});

test("running the seed again keeps my edits", async () => {
  await db.update(goals).set({ title: "Run outside" }).where(eq(goals.title, "Run"));
  await db.delete(goals).where(eq(goals.title, "Buy a new desktop PC"));
  await seed(db);
  expect(await db.$count(goals)).toBe(20);
  expect(await db.$count(goals, eq(goals.title, "Run outside"))).toBe(1);
});

test("deleting a goal deletes its targets, steps, and logs", async () => {
  const [hike] = await db.select().from(goals).where(eq(goals.title, "Hike mountains with my girlfriend"));
  await db.insert(logs).values({ goalId: hike.id, date: "2027-01-10", amount: 1 });
  await db.delete(goals).where(eq(goals.id, hike.id));
  expect(await db.$count(steps, eq(steps.goalId, hike.id))).toBe(0);
  expect(await db.$count(targets, eq(targets.goalId, hike.id))).toBe(0);
  expect(await db.$count(logs)).toBe(0);
});
