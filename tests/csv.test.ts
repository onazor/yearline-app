import { expect, test } from "vitest";
import { toCsv } from "../lib/csv.ts";

test("text with commas, quotes, and line breaks is quoted", () => {
  expect(toCsv([["date", "amount", "note"], ["2027-01-15", -7000, 'rent, "deposit"'], ["2027-01-16", 1, "line 1\nline 2"], ["2027-01-17", 0.5, null]]))
    .toBe('date,amount,note\r\n2027-01-15,-7000,"rent, ""deposit"""\r\n2027-01-16,1,"line 1\nline 2"\r\n2027-01-17,0.5,\r\n');
});
