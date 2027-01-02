import { drizzle } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";
import { expect, test } from "vitest";
import { allHabits, findItems, foodWeeks, isBalanced, habitMonth, hiddenItems, hiddenKey, isHidden, matchingFood, monthWeeks, nextMeal, ownItems, ownMeals, readItems, readMeal, targetStart, weekDays, readyHabits, resultWords, searchFood, weekMonth, withOwn, type FoodTarget } from "../lib/food.ts";
import { importFood, readFood } from "../lib/food-import.ts";
import { filterText, readFilters } from "../lib/filters.ts";
import * as schema from "../lib/schema.ts";

const habit = (key: string) => readyHabits.find((h) => h.key === key)!;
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

test("habits can move to Focus, and own habits count one item, also in weeks before they were added", () => {
  const none = { name: null, item: null, rule: null, unit: null };
  const habits = allHabits([{ ...none, key: "pork", isFocus: true }, { ...none, key: "fruit", isFocus: false }, { key: "a", isFocus: true, name: "Sweets", item: "Sweets", rule: "at most", unit: "days" }, { key: "b", isFocus: false, name: "Beef meals", item: "Beef", rule: "at least", unit: "meals" }]);
  expect(habits.filter((h) => h.focus).map((h) => h.name)).toEqual(["Vegetables", "Sugary drinks", "Pork", "Sweets"]);
  expect(habits.filter((h) => h.isOwn).map((h) => h.name)).toEqual(["Sweets", "Beef meals"]);
  expect(allHabits([])).toHaveLength(readyHabits.length);
  const entries = [food("2027-01-04", "Snack", ["Sweets"]), food("2027-01-04", "Drink", ["Sweets"]), food("2027-01-05", "Lunch", ["Beef"]), food("2027-01-05", "Dinner", ["Beef"]), food("2027-01-11", "Snack", ["Sweets", "Beef"])];
  const { weeks } = foodWeeks(entries, [{ habit: "a", startDate: "2027-01-11", amount: 2, isStep: false }], "2027-01-04", "2027-01-11", habits);
  expect(weeks.map((w) => [w.results.a.total, w.results.a.target, w.results.b.total])).toEqual([[1, null, 2], [1, 2, 0]]);
});

test("the form starts with the next meal", () => {
  expect(nextMeal(true, 8, [])).toBe("Breakfast");
  expect(nextMeal(true, 12, [])).toBe("Lunch");
  expect(nextMeal(true, 20, ["Dinner"])).toBe("Dinner");
  expect(nextMeal(false, 8, ["Breakfast", "Drink"])).toBe("Lunch");
});

test("a month has the weeks with most of their days in it", () => {
  expect(monthWeeks("2026-12")).toEqual(["2026-11-30", "2026-12-07", "2026-12-14", "2026-12-21", "2026-12-28"]);
  expect(monthWeeks("2027-01")).toEqual(["2027-01-01", "2027-01-04", "2027-01-11", "2027-01-18", "2027-01-25"]);
  expect(weekMonth("2026-12-28")).toBe("2026-12");
});

test("a month counts finished weeks, and is met with at least 3 of them", () => {
  const targets: FoodTarget[] = [{ habit: "fruit", startDate: "2027-01-04", amount: 1, isStep: false }];
  const fruit = (...dates: string[]) => foodWeeks(dates.map((d) => food(d, "Fruits", ["Fruit"])), targets, "2027-01-04", "2027-01-25").weeks;
  // the week of January 18 has no entries, so it is not in the average
  const weeks = fruit("2027-01-04", "2027-01-05", "2027-01-11", "2027-01-25");
  expect(habitMonth(weeks, "fruit", "2027-01", "2027-01-25")).toEqual({ average: 1.5, met: 2, weeks: 3, isMet: false });
  expect(habitMonth(weeks, "fruit", "2027-01", "2027-02-01")).toMatchObject({ met: 3, weeks: 4, isMet: true });
  expect(habitMonth(weeks, "pork", "2027-01", "2027-02-01")).toMatchObject({ weeks: 0, isMet: false });
  expect(habitMonth(weeks, "fruit", "2027-02", "2027-02-01").average).toBeNull();
});

test("filters of the food log", () => {
  const entries = [
    { ...food("2026-12-31", "Dinner", ["Pork", "Vegetables"], 1.5), dish: "Pork Sinigang" }, { ...food("2027-01-04", "Lunch", ["Pork"], 1), dish: "Pork Adobo" },
    { ...food("2027-01-05", "Drink", ["Coffee"]), dish: "Coffee 100%" }, { ...food("2027-01-06", "Lunch", ["Fried or fast food", "Chicken"], 1), dish: "Fried Chicken" },
  ];
  const set = (texts: string[], match = "") => readFilters(new URLSearchParams([...texts.map((t) => ["filter", t]), ["match", match]]), "food")!;
  const find = (texts: string[], match?: string) => matchingFood(entries, set(texts, match), "2027-01-06").map((e) => e.dish);
  expect(find(["date.in.this-month"])).toEqual(["Pork Adobo", "Coffee 100%", "Fried Chicken"]);
  expect(find(["date.between.2026-12-31~2027-01-04"])).toEqual(["Pork Sinigang", "Pork Adobo"]);
  expect(find(["date.before.2027-01-04"])).toEqual(["Pork Sinigang"]);
  expect(find(["date.from.2027-01-05"])).toEqual(["Coffee 100%", "Fried Chicken"]);
  expect(find(["meal.is.Lunch,Dinner", "items.is.Pork"])).toEqual(["Pork Sinigang", "Pork Adobo"]);
  expect(find(["meal.not.Lunch"])).toEqual(["Pork Sinigang", "Coffee 100%"]);
  expect(find(["items.all.Pork,Vegetables"])).toEqual(["Pork Sinigang"]);
  expect(find(["items.not.Pork,Coffee"])).toEqual(["Fried Chicken"]);
  expect(find(["rice.above.1", "items.is.Coffee"], "any")).toEqual(["Pork Sinigang", "Coffee 100%"]);
  expect(find(["rice.is.0"])).toEqual(["Coffee 100%"]);
  expect(find(["dish.starts.pork", "dish.without.ADOBO"])).toEqual(["Pork Sinigang"]);
  // a filter without a value does nothing, and a column of the other table is not a filter here
  expect(find(["items.is.", "amount.above.5"])).toHaveLength(4);
  expect(readFilters(new URLSearchParams("filter=items.is.Pork"))!.filters).toEqual([]);
  expect(["items.not.Pork,Beef", "items.is.Pork", "meal.is.Lunch,Dinner", "rice.least.4", "dish.contains.adobo"].map((t) => filterText(set([t]).filters[0], []))).toEqual(["Has no Pork or Beef", "Has Pork", "Meal: Lunch +1", "Rice ≥ 4", "Dish: adobo"]);
  expect(searchFood(entries, "fried chick").map((e) => e.dish)).toEqual(["Fried Chicken"]);
  expect(searchFood(entries, "100%")).toHaveLength(1);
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

test("own words are stored with their category, and count for it", () => {
  expect(readItems(" chia  seeds, PORK,, Oats", "Carbs")).toEqual(["Carbs: Chia seeds", "Pork", "Carbs: Oats"]);
  expect(ownItems([{ items: ["Pork", "Protein: Oats"] }, { items: ["Carbs: Chia seeds", "Protein: Oats"] }])).toEqual(["Carbs: Chia seeds", "Protein: Oats"]);
  expect(withOwn(["Lamb", "Protein: Goat"]).filter(([, names]) => names.some((n) => !readItems(n, "").includes(n)))).toEqual([["Protein", ["Pork", "Beef", "Chicken", "Egg", "Fish", "Tofu", "Other meat", "Protein: Goat"]], ["No category", ["Lamb"]]]);
  expect(isBalanced([food("2027-01-04", "Lunch", ["Vegetables", "Protein: Lamb", "Carbs: Oats"])])).toBe(true);
  expect(isBalanced([food("2027-01-04", "Lunch", ["Vegetables", "Lamb", "Carbs: Oats"])])).toBe(false);
});

test("own meals keep one spelling, and removed words are found in any category", () => {
  expect(ownMeals([{ meal: "Lunch" }, { meal: "Midnight snack" }, { meal: "Brunch" }, { meal: "Brunch" }])).toEqual(["Brunch", "Midnight snack"]);
  expect([" midnight  SNACK ", "drink", "pre-workout", " "].map((text) => readMeal(text, ["Midnight snack"]))).toEqual(["Midnight snack", "Drink", "Pre-workout", ""]);
  const rows = ["Pork", "Protein: Goat"].map((item) => ({ key: hiddenKey(item), isFocus: false, name: null, item: null, rule: null, unit: null }));
  expect(hiddenItems([...rows, { key: "pork" }])).toEqual(["pork", "goat"]);
  expect(allHabits(rows)).toHaveLength(readyHabits.length);
  expect(["Pork", "Protein: Goat", "Beef"].map((item) => isHidden(item, ["pork", "goat"]))).toEqual([true, true, false]);
});

test("the week around New Year is split on January 1, and its two parts have no targets", () => {
  expect(["2026-12-28", "2027-01-01", "2027-01-04"].map((start) => weekDays(start).length)).toEqual([4, 3, 7]);
  // the days of every year fill its weeks, and no month has more than 5
  for (let year = 2024; year < 2038; year++) {
    const weeks = Array.from({ length: 12 }, (_, i) => monthWeeks(`${year}-${String(i + 1).padStart(2, "0")}`));
    expect(Math.max(...weeks.map((w) => w.length))).toBe(5);
    expect(weeks.flat()[0]).toBe(`${year}-01-01`);
    expect(new Set(weeks.flat().flatMap(weekDays)).size).toBe(year % 4 ? 365 : 366);
  }
  expect(["2026-12-29", "2027-01-02", "2027-01-06"].map(targetStart)).toEqual(["2027-01-04", "2027-01-04", "2027-01-04"]);
  const entries = ["2026-12-31", "2027-01-01", "2027-01-02", "2027-01-04"].map((date) => ({ date, meal: "Fruits", dish: "Mango", rice: 0, items: ["Fruit"] }));
  const { weeks } = foodWeeks(entries, [{ habit: "fruit", startDate: "2026-06-01", amount: 1, isStep: false }], "2026-12-28", "2027-01-04");
  expect(weeks.map((w) => [w.start, w.results.fruit.total, w.results.fruit.target, w.results.fruit.met])).toEqual([["2026-12-28", 1, null, false], ["2027-01-01", 2, null, false], ["2027-01-04", 1, 1, true]]);
  const inWeek = (value: string) => matchingFood(entries, { filters: [{ property: "date", operator: "in", value }], any: false }, "2027-01-02").map((e) => e.date);
  expect([inWeek("this-week"), inWeek("last-week")]).toEqual([["2027-01-01", "2027-01-02"], ["2026-12-31"]]);
});
