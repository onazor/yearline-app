import { expect, test } from "vitest";
import { commonItems, parseAmount, targetText } from "../lib/format.ts";

test("amounts can be typed with a comma or a period", () => {
  expect(["0.5", "0,5", ".5", "20000", "20,000", "1,250,000.50", "1.5"].map(parseAmount)).toEqual([0.5, 0.5, 0.5, 20000, 20000, 1250000.5, 1.5]);
  expect(parseAmount("six")).toBeNaN();
});

test("a target that is not whole is shown for the year", () => {
  expect(targetText(1, "books", "month", 2027)).toBe("1 book per month");
  expect(targetText(6 / 12, "books", "month", 2027)).toBe("6 books per year");
  expect(targetText(100 / 52, "runs", "week", 2027)).toBe("100 runs per year");
});

test("the things written most often come first", () => {
  expect(commonItems(["Mango, banana", "", "Banana,  apple ", "banana", "a very long story about what happened that day"])).toEqual(["banana", "Mango", "apple"]);
  expect(commonItems([Array.from({ length: 20 }, (_, i) => `Fruit ${i}`).join()])).toHaveLength(8);
});
