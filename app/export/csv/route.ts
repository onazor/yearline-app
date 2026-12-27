import { asc, eq } from "drizzle-orm";
import { requireLogin } from "@/lib/auth";
import { toCsv } from "@/lib/csv";
import { db } from "@/lib/db";
import { today } from "@/lib/progress";
import { goals, logs, steps } from "@/lib/schema";

export async function GET() {
  await requireLogin();
  const rows = await db.select().from(logs).innerJoin(goals, eq(logs.goalId, goals.id)).leftJoin(steps, eq(logs.stepId, steps.id)).orderBy(asc(logs.date), asc(logs.id));
  const csv = toCsv([["date", "year", "category", "goal", "amount", "unit", "note", "link", "idea", "location", "review"], ...rows.map((r) => [r.logs.date, r.goals.year, r.goals.category, r.goals.title, r.logs.amount, r.goals.unit, r.logs.note, r.logs.link, r.steps?.title ?? null, r.steps?.location ?? null, r.steps?.review ?? null])]);
  // the first character tells Excel that the file is UTF-8, so letters like ñ are correct
  return new Response("\ufeff" + csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="yearline-logs-${today()}.csv"`, "Cache-Control": "no-store" } });
}
