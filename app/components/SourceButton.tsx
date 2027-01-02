import Link from "next/link";
import { sourceNames, sourcePages, type Source } from "@/lib/goal-source";

// a connected goal is logged in the other section, so this is in place of the +1 button
export const SourceButton = ({ kind, left }: { kind: Source["kind"]; left?: boolean }) => (
  <div className={`flex flex-wrap items-center gap-x-3 text-sm ${left ? "" : "ml-auto flex-row-reverse"}`}>
    <Link href={`${sourcePages[kind]}?new=1`} className={`button flex items-center ${left ? "button-primary" : ""}`}>{kind === "food" ? "Log food" : kind === "savings" ? "Add income" : "Add expense"}</Link>
    <span className="text-muted">{left ? "Counts by itself from" : "From"} {kind === "food" ? "the Food log" : kind === "savings" ? "income minus expenses" : sourceNames[kind]}</span>
  </div>
);
