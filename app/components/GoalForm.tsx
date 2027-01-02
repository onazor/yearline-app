"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createGoal, deleteGoal, updateGoal } from "@/app/actions";
import { itemName, withOwn } from "@/lib/food";
import type { Goal } from "@/lib/goals";
import { amountText, parseAmount } from "@/lib/format";
import { periodStarts, startOptions, type Period } from "@/lib/progress";
import { categories } from "@/lib/schema";
import { CategoryIcon } from "./CategoryName";
import { ErrorText } from "./ErrorText";
import { finishQuarters } from "./FinishBy";
import { useSave } from "./useSave";
import { CheckIcon, PlusIcon } from "./Icon";

const types = [["repeating", "Reach a number", "Such as 12 runs a month"], ["steps", "Finish steps", "Such as getting a certification"]] as const;
const statuses = [["active", "Active"], ["done", "Done"], ["paused", "Paused"], ["dropped", "Dropped"]];

// creates a goal, or edits the given one
export function GoalForm({ goal, year: firstYear, now, foodWords, expenseCategories }: { goal?: Goal; year: number; now: string; foodWords: string[]; expenseCategories: { id: number; name: string }[] }) {
  const router = useRouter();
  const { error, pending, save } = useSave();
  const [year, setYear] = useState(firstYear);
  const [type, setType] = useState<Goal["type"]>(goal?.type ?? "repeating");
  const [per, setPer] = useState<Period | "year">(goal?.period ?? "month");
  // a goal for the whole year is counted by month
  const period = per === "year" ? "month" : per;
  const [amount, setAmount] = useState("");
  const [unit, setUnit] = useState("");
  const [finishBy, setFinishBy] = useState("");
  const [chosenStart, setChosenStart] = useState("");
  const [source, setSource] = useState(goal?.source ?? "");
  const [confirming, setConfirming] = useState(false);

  const isYear = year >= 2000 && year <= 2099;
  const starts = isYear ? periodStarts(year, period) : [];
  const options = isYear ? startOptions(year, period, now) : [];
  // a target for the whole year always starts on its first day
  const start = per === "year" ? starts[0] : (options.find((o) => o.start === chosenStart) ?? options[0])?.start;
  const total = parseAmount(amount) * (per === "year" ? 1 : starts.filter((s) => s >= start).length);

  const sourceGroups: [string, [string, string][]][] = [
    ...withOwn(foodWords).map(([group, words]): [string, [string, string][]] => [`Food log: ${group}`, words.map((item) => [`food:${item}`, itemName(item)])]),
    ["Savings", [["savings:all", "Income minus expenses"]]],
    ["Expenses", expenseCategories.map((c) => [`expenses:${c.id}`, c.name])],
  ];
  // the chosen one stays in the list when it cannot be loaded or was deleted
  const isMissing = !!goal?.source && !sourceGroups.some(([, options]) => options.some(([value]) => value === goal.source));

  function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (goal) return save(() => updateGoal(goal.id, form), () => router.push(`/goals/${goal.id}`));
    save(async () => {
      const result = await createGoal(form);
      if ("error" in result) return result.error;
      router.push(`/goals/${result.id}`);
    });
  }

  return (
    <form onSubmit={submit} className="mt-6 max-w-2xl">
      <input name="title" aria-label="Title" required autoFocus={!goal} autoComplete="off" defaultValue={goal?.title} placeholder="What do you want to do?" className="mb-3 min-h-12 w-full border-b-2 border-line text-xl outline-none focus:border-accent font-semibold placeholder:font-normal placeholder:text-muted sm:text-2xl" />

      <div role="radiogroup" aria-labelledby="category-label" className="form-row">
        <span id="category-label" className="form-label">Category</span>
        <div className="flex flex-wrap gap-2">
          {categories.map((c) => <label key={c} className="choice"><input type="radio" name="category" value={c} required defaultChecked={goal?.category === c} className="choice-input" /><CategoryIcon name={c} className="size-4" />{c}</label>)}
        </div>
      </div>

      {goal ? (
        <div role="radiogroup" aria-labelledby="status-label" className="form-row">
          <span id="status-label" className="form-label">Status</span>
          <div>
            <div className="flex flex-wrap gap-2">
              {statuses.map(([value, name]) => <label key={value} className="choice"><input type="radio" name="status" value={value} defaultChecked={goal.status === value} className="choice-input" />{name}</label>)}
            </div>
            {goal.period && <p className="mt-2 text-sm text-muted">Pausing removes the target from the next {goal.period} on, including target changes you planned for later. Setting the goal back to Active restores the old target.</p>}
          </div>
        </div>
      ) : <>
        <div className="form-row">
          <label htmlFor="year" className="form-label">Year</label>
          <input id="year" name="year" type="number" min="2000" max="2099" required value={year || ""} onChange={(e) => setYear(Number(e.target.value))} className="field max-w-24" />
        </div>
        <div role="radiogroup" aria-labelledby="type-label" className="form-row">
          <span id="type-label" className="form-label">How to track it</span>
          <div className="grid gap-2 sm:grid-cols-2">
            {types.map(([value, name, example]) => (
              <label key={value} className="choice items-start rounded-md py-2">
                <input type="radio" name="type" value={value} checked={type === value} onChange={() => setType(value)} className="mt-0.5 size-4 shrink-0 accent-(--main)" />
                <span>{name}<span className="block font-normal text-muted">{example}</span></span>
              </label>
            ))}
          </div>
        </div>
      </>}

      {goal && type === "repeating" && (
        <div className="form-row">
          <label htmlFor="unit" className="form-label">Unit</label>
          <input id="unit" name="unit" required defaultValue={goal.unit ?? ""} className="field max-w-56" />
        </div>
      )}
      {!goal && type === "repeating" && <>
        <div className="form-row">
          <label htmlFor="amount" className="form-label">Target</label>
          <div>
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <input id="amount" name="amount" inputMode="decimal" autoComplete="off" required value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="How many" className="field w-26 placeholder:text-muted" />
              <input name="unit" aria-label="Unit" autoComplete="off" required value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="runs, books, or PHP" className="field min-w-40 flex-1 placeholder:text-muted sm:max-w-48" />
              <span className="flex items-center gap-2">per<select name="period" aria-label="For each" value={per} onChange={(e) => setPer(e.target.value as Period | "year")} className="field"><option value="week">week</option><option value="month">month</option><option value="quarter">quarter</option><option value="year">year</option></select></span>
            </div>
            {total > 0 && Number.isFinite(total) && unit.trim() && <p className="mt-2 text-sm text-muted">{per === "year" ? "Your target is" : "This adds up to"} {amountText(total, unit.trim())} in {year}.</p>}
          </div>
        </div>
        {per === "year" ? <input type="hidden" name="startDate" value={start ?? ""} /> : (
          <div className="form-row">
            <label htmlFor="start" className="form-label">Starting from</label>
            <select id="start" name="startDate" value={start} onChange={(e) => setChosenStart(e.target.value)} className="field sm:max-w-48">{options.map((o) => <option key={o.start} value={o.start}>{o.name}</option>)}</select>
          </div>
        )}
      </>}
      {type === "repeating" && (
        <div className="form-row">
          <label htmlFor="source" className="form-label">Counts from</label>
          <div>
            <select id="source" name="source" value={source} onChange={(e) => setSource(e.target.value)} className="field sm:max-w-72">
              <option value="">Logs on the goal page</option>
              {isMissing && <option value={goal.source!}>What is connected now</option>}
              {sourceGroups.map(([group, options]) => <optgroup key={group} label={group}>{options.map(([value, name]) => <option key={value} value={value}>{name}</option>)}</optgroup>)}
            </select>
            <p className="mt-2 text-sm text-muted">{source.startsWith("food:") ? "Each day with this in your Food log counts as 1." : source === "savings:all" ? "Each month counts what is left of your income after your expenses. This needs the unit PHP." : source ? "With the unit PHP, the amounts are added up. With any other unit, each day with an expense counts as 1." : "Connect this goal to your Food log, savings, or expenses, and it counts by itself."}</p>
          </div>
        </div>
      )}
      {!goal && type === "steps" && (
        <div role="radiogroup" aria-labelledby="finish-label" className="form-row">
          <span id="finish-label" className="form-label">Finish by</span>
          <div>
            <div className="flex flex-wrap gap-2">
              {finishQuarters.map(([value, name]) => <label key={name} className="choice"><input type="radio" name="finishBy" value={value} checked={finishBy === value} onChange={() => setFinishBy(value)} className="choice-input" />{name}</label>)}
            </div>
            <p className="mt-2 text-sm text-muted">By {finishQuarters.find(([value]) => value === finishBy)![2]}. You can add the steps after you create the goal.</p>
          </div>
        </div>
      )}

      <div className="form-row">
        <label htmlFor="notes" className="form-label">Notes</label>
        <textarea id="notes" name="notes" rows={3} defaultValue={goal?.notes} placeholder="Optional" className="field py-2 placeholder:text-muted" />
      </div>

      <div className="mt-4 sm:pl-36">
        <ErrorText>{error}</ErrorText>
        <div className="flex flex-wrap gap-2">
          <button disabled={pending} className="button button-primary">{goal ? <CheckIcon /> : <PlusIcon />}{goal ? "Save goal" : "Create goal"}</button>
          <button type="button" onClick={() => router.back()} className="text-button">Cancel</button>
          {goal && !confirming && <button type="button" onClick={() => setConfirming(true)} className="button ml-auto">Delete goal</button>}
          {goal && confirming && <button type="button" disabled={pending} onClick={() => save(() => deleteGoal(goal.id), () => router.push(`/${goal.year}`))} className="button ml-auto">Yes, delete this goal and its steps</button>}
        </div>
      </div>
    </form>
  );
}
