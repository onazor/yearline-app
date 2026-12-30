// node scripts/import-food.ts food.csv [plan.json], and plan.json has { targets, plan } with rows of food_targets and food_plan
import { readFileSync } from "node:fs";
import { db } from "../lib/db.ts";
import { importFood, readFood } from "../lib/food-import.ts";
import { foodPlan, foodTargets } from "../lib/schema.ts";

const [file, planFile] = process.argv.slice(2);
if (!file) throw new Error("Use: node scripts/import-food.ts food.csv [plan.json]");

const { rows, repeated } = readFood(readFileSync(file, "utf8"));
const added = await importFood(db, rows);
console.log(`Added ${added} entries. ${rows.length - added} were there already, and ${repeated} repeated rows were skipped.`);
if (planFile) {
  // what was set in the app before stays
  const { targets, plan } = JSON.parse(readFileSync(planFile, "utf8"));
  const addedTargets = await db.insert(foodTargets).values(targets).onConflictDoNothing().returning();
  const addedPlan = await db.insert(foodPlan).values(plan).onConflictDoNothing().returning();
  console.log(`Added ${addedTargets.length} targets and ${addedPlan.length} planned meals.`);
}
