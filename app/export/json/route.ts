import { requireLogin } from "@/lib/auth";
import { db } from "@/lib/db";
import { today } from "@/lib/progress";
import { goals, logs, reviews, steps, targets } from "@/lib/schema";

export async function GET() {
  await requireLogin();
  const data = { exportedOn: today(), goals: await db.select().from(goals), targets: await db.select().from(targets), steps: await db.select().from(steps), logs: await db.select().from(logs), reviews: await db.select().from(reviews) };
  return new Response(JSON.stringify(data, null, 2), { headers: { "Content-Type": "application/json", "Content-Disposition": `attachment; filename="yearline-${today()}.json"`, "Cache-Control": "no-store" } });
}
