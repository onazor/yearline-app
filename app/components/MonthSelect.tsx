"use client";

import { useRouter } from "next/navigation";
import { startTransition, useOptimistic } from "react";
import { formatDate } from "@/lib/format";

const months = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, "0"));

// the month and the year of a page, month is written as 2027-01
export function MonthSelect({ month, years, path, label }: { month: string; years: number[]; path: string; label: string }) {
  const router = useRouter();
  // shows the choice right away, while the page loads
  const [[year, number], setShown] = useOptimistic(month.split("-"));

  const open = (next: string) => startTransition(() => {
    setShown(next.split("-"));
    router.push(`${path}?month=${next}`, { scroll: false });
  });

  return (
    <div role="group" aria-label={label} className="flex gap-2">
      <select value={number} onChange={(e) => open(`${year}-${e.target.value}`)} aria-label="Month" className="field w-36 font-medium">
        {months.map((m) => <option key={m} value={m}>{formatDate(`2027-${m}-01`, { month: "long" })}</option>)}
      </select>
      <select value={year} onChange={(e) => open(`${e.target.value}-${number}`)} aria-label="Year" className="field w-24 font-medium">
        {years.map((y) => <option key={y}>{y}</option>)}
      </select>
    </div>
  );
}
