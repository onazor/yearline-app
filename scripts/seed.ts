import { db } from "../lib/db.ts";
import { addStartCategories } from "../lib/expense-import.ts";
import { expensesDb } from "../lib/expenses-db.ts";
import { seed } from "../lib/seed.ts";

const added = await seed(db);
console.log(added ? `Added ${added} goals for 2027.` : "2027 already has goals, nothing was added.");

const categories = await addStartCategories(expensesDb);
console.log(categories ? `Added ${categories} expense categories.` : "The expense categories are already there.");
