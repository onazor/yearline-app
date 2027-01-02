import Link from "next/link";
import { sourceNames, type Source } from "@/lib/goal-source";

// a connected goal is logged in the other section, so this is in place of the +1 button
export const SourceButton = ({ kind, left }: { kind: Source["kind"]; left?: boolean }) => (
  <div className={`flex flex-wrap items-center gap-x-3 text-sm ${left ? "" : "ml-auto flex-row-reverse"}`}>
    <Link href={`/${kind}?new=1`} className={`button flex items-center ${left ? "button-primary" : ""}`}>{kind === "food" ? "Log food" : "Add expense"}</Link>
    <span className="text-muted">{left ? "Counts by itself from" : "From"} {kind === "food" ? "the Food log" : sourceNames[kind]}</span>
  </div>
);
