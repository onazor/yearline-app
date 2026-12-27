import { and, eq } from "drizzle-orm";
import { requireLogin } from "@/lib/auth";
import { db } from "@/lib/db";
import { findPreview } from "@/lib/preview";
import { goals, steps } from "@/lib/schema";

// saves the picture and description of an idea's link, this is not a save action because those run one at a time
export async function POST(_request: Request, { params }: RouteContext<"/preview/[id]">) {
  await requireLogin();
  const [row] = await db.select().from(steps).innerJoin(goals, eq(steps.goalId, goals.id)).where(eq(steps.id, Number((await params).id) || 0));
  const step = row?.steps;
  if (!step?.link || step.previewLink === step.link) return new Response(null, { status: 204 });
  const preview = await findPreview(step.link, /^books?$/i.test(row.goals.unit ?? "") ? step.title : null);
  // a description that was typed is kept, and nothing is saved when the link changed in the meantime
  await db.update(steps).set({ previewLink: step.link, image: preview.image, description: step.description || preview.description }).where(and(eq(steps.id, step.id), eq(steps.link, step.link)));
  return new Response(null, { status: 204 });
}
