import { drizzle } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";
import { expect, test } from "vitest";
import { findItems, foodWeeks, habits, isBalanced, nextMeal, resultWords, weekdayOf, type FoodTarget } from "../lib/food.ts";
import { importFood, readFood } from "../lib/food-import.ts";
import * as schema from "../lib/schema.ts";

const habit = (key: string) => habits.find((h) => h.key === key)!;
const food = (date: string, meal: string, items: string[], rice = 0) => ({ date, meal, items, rice });

test("finds what is in a dish from its name", () => {
  expect(findItems("Pork Sinigang w/ Talong, Labanos, Okra", "Dinner")).toEqual(["Vegetables", "Pork"]);
  expect(findItems("Garlic Pepper Beef; Watermelon", "Lunch")).toEqual(["Fruit", "Beef"]);
  expect(findItems("Jollibee - 1 pc. Fried Chicken", "Dinner")).toEqual(["Chicken", "Fried or fast food", "Eating out"]);
  expect(findItems("Kimchi Fried Rice, Fried Egg", "Breakfast")).toEqual(["Egg"]);
  expect(findItems("Tuna Sisig", "Lunch")).toEqual(["Fish"]);
  expect(findItems("Peach Mango Pie", "Snack")).not.toContain("Fruit");
  // a drink is never fruit or fried food
  expect(findItems("Watermelon", "Drink")).not.toContain("Fruit");
});

test("only real sugar makes coffee a sugary drink", () => {
  expect(findItems("2 pcs. Nescafe Sticks w/ 3 tsps. Sugar", "Drink")).toContain("Sugary drink");
  for (const dish of ["2 Nescafe Sticks, 3 Coffee Mate, 1 Artificial Sugar", "Coffee without sugar", "Coffee"]) expect(findItems(dish, "Drink")).not.toContain("Sugary drink");
  expect(findItems("Egg; coffee with sugar", "Breakfast")).toContain("Sugary drink");
  expect(findItems("Pork with brown sugar", "Dinner")).not.toContain("Sugary drink");
});

test("a meal is balanced with carbs, protein, and vegetables, also over several rows", () => {
  const meal = [food("2027-01-04", "Lunch", ["Pork"], 1)];
  expect(isBalanced(meal)).toBe(false);
  expect(isBalanced([...meal, food("2027-01-04", "Lunch", ["Vegetables"])])).toBe(true);
  expect(isBalanced([food("2027-01-04", "Lunch", ["Vegetables", "Beef", "Bread"])])).toBe(true);
});

test("weekly habits count days or meals", () => {
  const entries = [
    food("2027-01-04", "Lunch", ["Vegetables", "Pork"], 2), food("2027-01-04", "Dinner", ["Vegetables", "Pork", "Pork"], 2), food("2027-01-04", "Dinner", ["Pork"]),
    food("2027-01-06", "Snack", ["Pork", "Fruit"]), food("2027-01-10", "Drink", ["Sugary drink"]), food("2027-01-11", "Lunch", ["Vegetables"]),
  ];
  const { results, loggedDays } = foodWeeks(entries, [], "2027-01-04", "2027-01-04").weeks[0];
  expect(loggedDays).toBe(3);
  expect(Object.fromEntries(Object.entries(results).map(([key, r]) => [key, r.total]))).toMatchObject({ vegetables: 1, pork: 2, fruit: 1, sugary: 1, balanced: 2, rice: 1, fried: 0 });
  expect(results.sugary.byDay).toEqual([0, 0, 0, 0, 0, 0, 1]);
});

test("a limit needs at least 4 days with entries", () => {
  const targets: FoodTarget[] = [{ habit: "fried", startDate: "2027-01-04", amount: 3, isStep: false }];
  const days = (count: number) => Array.from({ length: count }, (_, i) => food(`2027-01-0${4 + i}`, "Lunch", []));
  const fried = (count: number) => foodWeeks(days(count), targets, "2027-01-04", "2027-01-04").weeks[0];
  expect(fried(3).results.fried.met).toBe(false);
  expect(resultWords(habit("fried"), fried(3).results.fried, 3, true)).toBe("Too few logs");
  expect(fried(4).results.fried.met).toBe(true);
  expect(resultWords(habit("fried"), fried(4).results.fried, 4, false)).toBe("3 left");
});

test("the next step waits until the target before it was met in 3 of the last 4 weeks", () => {
  const targets: FoodTarget[] = [{ habit: "fruit", startDate: "2027-01-04", amount: 1, isStep: false }, { habit: "fruit", startDate: "2027-01-18", amount: 2, isStep: true }];
  const fruit = (...dates: string[]) => foodWeeks(dates.map((d) => food(d, "Fruits", ["Fruit"])), targets, "2027-01-04", "2027-02-01");
  const amounts = (result: ReturnType<typeof fruit>) => result.weeks.map((w) => w.results.fruit.target);
  // met in the weeks of January 4, 11, and 18, so the step starts on January 25
  expect(amounts(fruit("2027-01-04", "2027-01-11", "2027-01-18"))).toEqual([1, 1, 1, 2, 2]);
  const waiting = fruit("2027-01-04", "2027-01-18");
  expect(amounts(waiting)).toEqual([1, 1, 1, 1, 1]);
  expect(waiting.next.fruit).toEqual({ amount: 2, startDate: "2027-01-18", weeksMet: 1 });

  // a change by hand starts at once, and a step never makes a target easier
  targets.push({ habit: "fruit", startDate: "2027-01-25", amount: 5, isStep: false }, { habit: "fruit", startDate: "2027-02-01", amount: 3, isStep: true });
  expect(amounts(fruit("2027-01-04"))).toEqual([1, 1, 1, 5, 5]);
});

test("the form starts with the next meal", () => {
  expect(nextMeal(true, 8, [])).toBe("Breakfast");
  expect(nextMeal(true, 12, [])).toBe("Lunch");
  expect(nextMeal(true, 20, ["Dinner"])).toBe("Dinner");
  expect(nextMeal(false, 8, ["Breakfast", "Drink"])).toBe("Lunch");
  expect(weekdayOf("2027-01-04")).toBe(1);
  expect(weekdayOf("2027-01-10")).toBe(7);
});

test("imports the food table from Notion, and adds only what is missing", async () => {
  const file = `\ufeffDate,Category,Dish,Cups of Rice,Carb Type,Drink Type,Fruit | Veggy,Tag,Notes
"May 1, 2026",Lunch,"Pork Curry;  Watermelon",1.5,Rice,Water,Fruit,"Restaurant/Takeout, Instant",
"May 1, 2026",Lunch,Pork Curry; Watermelon,1,Rice,Water,Fruit,,
"May 1, 2026",Coffee,Coffee,0,None,Coffee,None,,
"May 1, 2026",Coffee,Coffee,0,None,Coffee,None,,
"May 2, 2026", Merienda,Palabok,,"Mixed Carb, Noodles",Soft Drink,None,,
`;
  const { rows, repeated } = readFood(file);
  expect(repeated).toBe(1);
  expect(rows).toHaveLength(4);
  expect(rows[0]).toEqual({ date: "2026-05-01", meal: "Lunch", dish: "Pork Curry; Watermelon", rice: 1.5, items: ["Fruit", "Pork", "Water", "Eating out"], note: "Instant" });
  expect(rows[3]).toMatchObject({ meal: "Snack", rice: 0, items: ["Sugary drink", "Noodles", "Other carbs", "Soft drink"] });

  const db = drizzle({ connection: "file::memory:?cache=shared", schema });
  await migrate(db, { migrationsFolder: "drizzle" });
  expect(await importFood(db, rows)).toBe(4);
  expect(await importFood(db, [...rows, { ...rows[0], date: "2026-05-03" }])).toBe(1);
  expect(await db.$count(schema.foodEntries)).toBe(5);
});
