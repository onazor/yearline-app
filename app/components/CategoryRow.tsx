import { statusText, type Goal } from "@/lib/goals";
import { CategoryName } from "./CategoryName";

// the name of a category above its goals, with their number under the Status column. The row gives the columns of the table
export function CategoryRow({ goals, now, row }: { goals: Goal[]; now: string; row: "year-row" | "quarter-row" }) {
  const behind = goals.filter((g) => statusText(g, now) === "Behind").length;
  return (
    <h2 className={`category-row ${row} items-center max-lg:flex max-lg:justify-between lg:px-0`}>
      <span className="flex lg:pl-2"><CategoryName name={goals[0].category} /></span>{" "}
      <span className="text-sm font-normal text-muted whitespace-nowrap lg:w-max lg:pl-2.25">{goals.length} {goals.length === 1 ? "goal" : "goals"}{behind > 0 && `, ${behind} behind`}</span>
      {/* browsers give the columns other widths when cells are missing, so the rest of the row has empty ones */}
      {Array.from({ length: row === "year-row" ? 5 : 4 }, (_, i) => <span key={i} className="max-lg:hidden" />)}
    </h2>
  );
}
