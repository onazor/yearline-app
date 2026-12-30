// node scripts/import-food.ts food.csv [targets.json], and targets.json has { targets } with rows of food_targets
import { readFileSync } from "node:fs";
import { db } from "../lib/db.ts";
import { importFood, readFood } from "../lib/food-import.ts";
import { foodTargets } from "../lib/schema.ts";

const [file, targetsFile] = process.argv.slice(2);
if (!file) throw new Error("Use: node scripts/import-food.ts food.csv [targets.json]");

const { rows, repeated } = readFood(readFileSync(file, "utf8"));
const added = await importFood(db, rows);
console.log(`Added ${added} entries. ${rows.length - added} were there already, and ${repeated} repeated rows were skipped.`);
if (targetsFile) {
  // what was set in the app before stays
  const { targets } = JSON.parse(readFileSync(targetsFile, "utf8"));
  const addedTargets = await db.insert(foodTargets).values(targets).onConflictDoNothing().returning();
  console.log(`Added ${addedTargets.length} targets.`);
}
