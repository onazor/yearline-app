import { expect, test } from "vitest";
import { allPictures, categoryPicture, foodPicture, goalPicture, yearPictures } from "../app/components/story-pictures.ts";
import { readdirSync } from "node:fs";
import { itemGroups } from "../lib/food.ts";
import { categoryIcons } from "../lib/category-icons.ts";
import { foodFacts, goalFacts, moneyFacts, wrappedFacts, wrappedIsOut, type GoalRow } from "../lib/wrapped.ts";

const spent = [
  { date: "2027-01-05", name: "Jeep", amount: 13, category: "Transportation" },
  { date: "2027-01-05", name: "jeep ", amount: 15, category: "Transportation" },
  { date: "2027-02-10", name: "Shoes", amount: 2000.1, category: "Shopping" },
  { date: "2027-02-10", name: "Lunch", amount: 200.2, category: "Food" },
];
const step = (id: number, title: string, doneDate: string | null, droppedDate: string | null = null) => ({ id, goalId: 1, parentId: null, title, link: "", image: "", description: "", previewLink: "", location: "", review: "", plannedQuarter: null, dueDate: null, doneDate, droppedDate, sortOrder: 0 });
const log = (id: number, date: string, amount: number) => ({ id, goalId: 1, stepId: null, date, amount, note: "", link: "" });
const goal = (values: Partial<GoalRow>): GoalRow => ({ id: 1, year: 2027, category: "Career", title: "Goal", type: "steps", unit: null, period: null, status: "active", notes: "", finishBy: null, source: null, sortOrder: 0, targets: [], steps: [], logs: [], isDone: false, hasPlaces: false, ...values });

test("the spending of a year", () => {
  const facts = moneyFacts(spent, 2027, "2027-02-28", 3000)!;
  expect(facts).toMatchObject({ total: 2228.3, count: 4, months: [28, 2200.3], topMonth: 1, lessThanLastYear: 771.7, daysWithout: 57 });
  expect(facts.categories.map((c) => c.name)).toEqual(["Shopping", "Food", "Transportation"]);
  // the same name counts together, also with other letters or a space
  expect(facts.regulars).toEqual([{ name: "Jeep", total: 28, count: 2 }]);
  expect(facts.biggestDay).toEqual({ date: "2027-02-10", total: 2200.3, count: 2, top: "Shoes", category: "Shopping" });
  expect(moneyFacts(spent, 2027, "2027-02-28", 0)!.lessThanLastYear).toBeNull();
  expect(moneyFacts([], 2027, "2027-02-28", 0)).toBeNull();
});

test("the food of a year", () => {
  const facts = foodFacts([{ date: "2027-01-01", rice: 1.5, items: ["Pork", "Vegetables"] }, { date: "2027-01-01", rice: 1, items: ["Pork", "Vegetables"] }, { date: "2027-01-02", rice: 0, items: ["Chicken", "Coffee"] }])!;
  expect(facts).toMatchObject({ count: 3, days: 2, rice: 2.5, proteins: [{ name: "Pork", count: 2 }, { name: "Chicken", count: 1 }], drinks: [{ name: "Coffee", count: 1 }], habits: [{ name: "Vegetables", days: 1 }] });
  expect(foodFacts([])).toBeNull();
});

test("the goals of a year", () => {
  const facts = goalFacts([
    goal({ title: "License", isDone: true, steps: [step(1, "Exam", "2027-02-01"), step(2, "Card", "2027-03-01"), step(3, "Old", "2027-03-02", "2027-03-03")] }),
    goal({ title: "Later", status: "dropped", steps: [step(4, "No", "2027-02-01")] }),
    goal({ title: "Run", type: "repeating", unit: "runs", period: "month", logs: [log(1, "2027-01-03", 1), log(2, "2026-12-31", 5)] }),
    goal({ title: "Save", type: "repeating", unit: "PHP", period: "month", logs: [log(3, "2027-01-31", 500), log(4, "2027-03-05", -100)] }),
    goal({ title: "Eat out", type: "repeating", unit: "restaurants", period: "month", hasPlaces: true, steps: [step(5, "B", "2027-03-04"), step(6, "A", "2027-01-04"), step(7, "Open", null)] }),
  ], 2027, "2027-03-31");
  expect(facts).toEqual({ count: 4, steps: 2, done: [{ title: "License", date: "2027-03-01" }], totals: [{ title: "Run", unit: "runs", total: 1 }], saved: { total: 400, months: [500, 500, 400] }, places: ["A", "B"] });
});

test("the whole story stops at today, and works without data", () => {
  const facts = wrappedFacts({ year: 2027, now: "2027-02-09", goals: [], spent, spentLastYear: 0, food: [], jobs: [{ title: "Old", startDate: "2020-01-01", endDate: "2026-12-31" }, { title: "Now", startDate: "2026-05-01", endDate: null }, { title: "Next", startDate: "2027-05-01", endDate: null }] });
  expect(facts).toMatchObject({ isOver: false, records: 2, food: null, jobs: [{ title: "Now" }] });
  expect(facts.days).toHaveLength(40);
  expect(facts.days.filter(Boolean)).toHaveLength(1);
  expect(wrappedFacts({ year: 2026, now: "2027-02-09", goals: [], spent: [], spentLastYear: 0, food: [], jobs: [] })).toMatchObject({ isOver: true, records: 0, money: null });
});

test("every picture of the story exists", () => {
  const goalNames = [{ title: "Play badminton", unit: "sessions" }, { title: "Run", unit: "runs" }, { title: "Something else", unit: "times" }];
  expect(goalNames.map(goalPicture)).toEqual(["badminton", "shoe", "star"]);
  const names = [...Object.keys(categoryIcons).map(categoryPicture), categoryPicture("My own"), ...Object.values(itemGroups).flat().map(foodPicture), ...goalNames.map(goalPicture)];
  const files = readdirSync("public/wrapped").filter((f) => f.endsWith(".webp")).map((f) => f.replace(".webp", ""));
  expect(allPictures.toSorted()).toEqual(files.toSorted());
  expect(names.filter((name) => !files.includes(name))).toEqual([]);
  const facts = wrappedFacts({ year: 2027, now: "2027-02-28", goals: [], spent, spentLastYear: 0, food: [{ date: "2027-01-01", rice: 2, items: ["Pork"] }], jobs: [] });
  expect(yearPictures(facts)).toEqual(["rice", "pork", "purse"]);
});

test("the story of a year comes out on December 25 and stays", () => {
  expect(["2027-01-01", "2027-12-24", "2027-12-25", "2028-06-01"].map((now) => wrappedIsOut(2027, now))).toEqual([false, false, true, true]);
});
