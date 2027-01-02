import { expect, test } from "vitest";
import { linkedLogs, readSource, savingsLogs, sourceText } from "../lib/goal-source.ts";

test("a goal says what it is connected to", () => {
  expect(readSource("food:Protein: Lamb")).toEqual({ kind: "food", item: "Protein: Lamb" });
  expect(readSource("expenses:3")).toEqual({ kind: "expenses", categoryId: 3 });
  expect([null, "", "food:", "expenses:Food", "goals:1"].map(readSource)).toEqual([null, null, null, null, null]);
  expect(sourceText(readSource("food:Protein: Lamb")!, [])).toBe("Food log, Lamb");
  expect(sourceText(readSource("expenses:3")!, [{ id: 3, name: "Health" }])).toBe("Expenses, Health");
});

test("a day counts once, and pesos add up", () => {
  const entries = [{ id: 1, date: "2027-01-01", name: "Pomelo", amount: 50 }, { id: 2, date: "2027-01-02", name: "Pomelo", amount: 20 }, { id: 3, date: "2027-01-02", name: "Mango", amount: 30 }];
  expect(linkedLogs("days", entries, ["2027-01-01"])).toEqual([{ id: -2, date: "2027-01-02", amount: 1, note: "Pomelo, Mango" }]);
  expect(linkedLogs("PHP", entries, ["2027-01-01"]).map((l) => l.amount)).toEqual([50, 20, 30]);
});

test("savings are income minus expenses for each month, and a month with its own log does not count twice", () => {
  expect(sourceText(readSource("savings:all")!, [])).toBe("Income minus expenses");
  expect(readSource("savings:3")).toBeNull();
  const months = [{ month: "2027-01", earned: 1000, spent: 400, last: "2027-01-30" }, { month: "2027-02", earned: 0, spent: 50.5, last: "2027-02-03" }, { month: "2027-03", earned: 900, spent: 100, last: "2027-03-31" }];
  const logs = savingsLogs(months, ["2027-01-05"]);
  expect(logs).toEqual([{ id: -202702, date: "2027-02-03", amount: -50.5, note: "₱0.00 earned, ₱50.50 spent" }, { id: -202703, date: "2027-03-31", amount: 800, note: "₱900.00 earned, ₱100.00 spent" }]);
});
