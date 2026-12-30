"use client";

import { useState } from "react";
import { deleteTarget, saveTarget, saveYearTarget } from "@/app/actions";
import { ErrorText } from "./ErrorText";
import { useSave } from "./useSave";
import { CheckIcon } from "./Icon";

type StartOption = { start: string; name: string };

// amount is the target now, and targetStarts are the first days of all targets in use
export function TargetForm({ goalId, unit, period, yearly, amount, options, targetStarts, now }: { goalId: number; unit: string; period: string; yearly: boolean; amount: number; options: StartOption[]; targetStarts: string[]; now: string }) {
  const { error, pending, save } = useSave();
  const [per, setPer] = useState(yearly ? "year" : period);
  const [start, setStart] = useState(options[0].start);
  // in the first period of a year, "This month" already is the whole year
  const wholeYear = options.find((o) => o.name === "The whole year");
  const isFirst = start === (wholeYear ?? options[0]).start;

  function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    save(() => saveTarget(goalId, form));
  }

  const notes = [
    wholeYear && isFirst && start <= now && `This also changes the ${period}s that have passed.`,
    !isFirst && `Each ${period} before that keeps its old target.`,
    !isFirst && targetStarts.some((s) => s > start) && "This replaces the targets planned after that.",
    per === "year" && `The total for the year is spread evenly over its ${period}s.`,
  ].filter(Boolean).join(" ");

  return (
    <form onSubmit={submit}>
      <div className="flex flex-wrap items-end gap-3">
        <label className="label w-40">How many {unit}?<input name="amount" inputMode="decimal" autoComplete="off" required defaultValue={amount || ""} className="field text-ink" /></label>
        <label className="label">For each<select name="per" value={per} onChange={(e) => setPer(e.target.value)} className="field text-ink"><option value={period}>{period.charAt(0).toUpperCase() + period.slice(1)}</option><option value="year">Year</option></select></label>
        <label className="label">Starting from<select name="startDate" value={start} onChange={(e) => setStart(e.target.value)} className="field text-ink">{options.map((o) => <option key={o.start} value={o.start}>{o.name}</option>)}</select></label>
        <button disabled={pending} className="button button-primary"><CheckIcon />Save target</button>
      </div>
      {notes && <p className="mt-2 text-sm text-muted">{notes}</p>}
      <ErrorText>{error}</ErrorText>
    </form>
  );
}

// for books and other things that are counted for the year
export function YearTargetForm({ goalId, unit, year, total }: { goalId: number; unit: string; year: number; total: number }) {
  const { error, pending, save } = useSave();

  function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    save(() => saveYearTarget(goalId, form));
  }

  return (
    <form onSubmit={submit}>
      <label htmlFor="year-target" className="label">How many {unit} in {year}?</label>
      <div className="mt-1 flex gap-2">
        <input id="year-target" name="total" inputMode="numeric" autoComplete="off" required defaultValue={total} className="field max-w-24 text-ink" />
        <button disabled={pending} className="button button-primary"><CheckIcon />Save target</button>
      </div>
      <ErrorText>{error}</ErrorText>
    </form>
  );
}

export function DeleteTarget({ id, label }: { id: number; label: string }) {
  const { error, pending, save } = useSave();
  return <><button onClick={() => save(() => deleteTarget(id))} disabled={pending} aria-label={`Delete target, ${label}`} className="text-button">Delete</button><ErrorText>{error}</ErrorText></>;
}
