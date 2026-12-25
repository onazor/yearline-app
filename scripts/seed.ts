import { db } from "../lib/db.ts";
import { seed } from "../lib/seed.ts";

const added = await seed(db);
console.log(added ? `Added ${added} goals for 2027.` : "2027 already has goals, nothing was added.");
