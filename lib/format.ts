import { periodStarts, wholePart, type Period, type PeriodResult } from "./progress.ts";

export const formatNumber = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 2 });

// "1 run" and "12 runs", units are saved as plurals
export const unitFor = (amount: number, unit: string) => (Math.abs(amount) === 1 ? unit.replace(/s$/, "") : unit);

export const amountText = (amount: number, unit: string) => `${formatNumber(amount)} ${unitFor(amount, unit)}`;

// "12 runs per month", or "6 books per year" when the share of a month is not a whole number
export function targetText(amount: number, unit: string, period: Period, year: number) {
  return Number.isInteger(amount) ? `${amountText(amount, unit)} per ${period}` : `${amountText(wholePart(amount * periodStarts(year, period).length), unit)} per year`;
}

// reads "20,000" as 20000, and "0,5" as 0.5 because some countries write decimals with a comma
export const parseAmount = (text: string) => Number(/^[1-9]\d{0,2}(,\d{3})+(\.\d+)?$/.test(text) ? text.replaceAll(",", "") : text.replace(",", "."));

// "Mango, banana" becomes two things
export const splitItems = (note: string) => note.split(",").map((item) => item.trim()).filter(Boolean);

// the things written most often in the notes, such as "Banana", where "banana" is the same thing
export function commonItems(notes: string[]) {
  const found = new Map<string, { name: string; count: number }>();
  for (const name of notes.flatMap(splitItems).filter((item) => item.length <= 30)) {
    const item = found.get(name.toLowerCase()) ?? { name, count: 0 };
    found.set(name.toLowerCase(), { ...item, count: item.count + 1 });
  }
  return [...found.values()].sort((a, b) => b.count - a.count).slice(0, 8).map((item) => item.name);
}

// "7 of 12 runs", or just "7 runs" when there is no target
export const resultText = (r: { total: number; target: number }, unit: string) => (r.target ? `${formatNumber(r.total)} of ${amountText(r.target, unit)}` : amountText(r.total, unit));

export function formatDate(date: string, options: Intl.DateTimeFormatOptions = { weekday: "short", month: "short", day: "numeric" }) {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", { ...options, timeZone: "UTC" });
}

export const fullDate = (date: string) => formatDate(date, { month: "short", day: "numeric", year: "numeric" });

export function periodName(r: PeriodResult, period: Period) {
  if (period === "week") return `${formatDate(r.start, { month: "short", day: "numeric" })} to ${formatDate(r.end, { month: "short", day: "numeric" })}`;
  return period === "month" ? formatDate(r.start, { month: "long" }) : `Q${r.quarter}`;
}
