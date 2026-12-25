import type { Period, PeriodResult } from "./progress.ts";

export const formatNumber = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 2 });

// "1 run" and "12 runs", units are saved as plurals
export const unitFor = (amount: number, unit: string) => (Math.abs(amount) === 1 ? unit.replace(/s$/, "") : unit);

export const amountText = (amount: number, unit: string) => `${formatNumber(amount)} ${unitFor(amount, unit)}`;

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
