"use client";

import Link from "next/link";
import { useState } from "react";
import { deleteFood, saveFood } from "@/app/food/actions";
import { filterQuery, monthFilter } from "@/lib/filters";
import { isBalanced, mainMeals } from "@/lib/food";
import { formatDate, formatNumber } from "@/lib/format";
import { ErrorText } from "./ErrorText";
import { FoodForm, type Entry, type FoodField, type FormInfo, type KnownDish } from "./FoodForm";
import { FoodTags } from "./FoodTags";
import { useSave } from "./useSave";

const longDate = (date: string) => formatDate(date, { month: "long", day: "numeric", year: "numeric" });

// the empty row is next to the newest day, as in the expense table. entries are the ones that match the filters, and logged has all entries of these days
export function FoodTable({ entries, logged, dishes, newestFirst, newDate, now, hour, canAdd, startNew, children }: { entries: Entry[]; logged: Entry[]; dishes: KnownDish[]; newestFirst: boolean; newDate: string; now: string; hour: number; canAdd: boolean; startNew: boolean; children?: React.ReactNode }) {
  const [date, setDate] = useState(newDate);
  const [added, setAdded] = useState<{ count: number; dish: string; date: string }>();
  const [deleted, setDeleted] = useState<Entry>();
  const { error, pending, save } = useSave();
  const info: FormInfo = { now, hour, logged, known: new Map(dishes.map((d) => [d.dish.toLowerCase(), d])) };
  // the filters can hide what was just added
  const isShown = added && entries.some((e) => e.dish === added.dish && e.date === added.date);
  // the row starts again after each entry, with the same date
  const newRow = canAdd && <li className="row"><FoodForm key={added?.count ?? 0} info={info} date={date} focus={added || startNew ? "dish" : undefined} onSaved={handleAdded} /></li>;

  function handleAdded(form: FormData) {
    const day = String(form.get("date"));
    setDate(day);
    setDeleted(undefined);
    setAdded({ count: (added?.count ?? 0) + 1, dish: String(form.get("dish")).trim(), date: day });
  }
  const remove = (entry: Entry) => save(() => deleteFood(entry.id), () => { setAdded(undefined); setDeleted(entry); });
  function undo() {
    const { date, meal, dish, rice, items, note } = deleted!;
    const form = new FormData();
    for (const [key, value] of Object.entries({ date, meal, dish, rice: String(rice), note })) form.set(key, value);
    for (const item of items) form.append("item", item);
    save(() => saveFood(null, form), () => setDeleted(undefined));
  }

  return (
    <>
      <datalist id="known-dishes">{dishes.map((d) => <option key={d.dish} value={d.dish} />)}</datalist>
      <div aria-hidden className="food-row table-head mt-4">
        {["Date", "Meal", "Dish", "Rice", "What is in it"].map((name) => <span key={name} className={`px-2 py-1 ${name === "Rice" ? "text-right" : ""}`}>{name}</span>)}
      </div>
      <ul aria-label="Food log" className="max-lg:mt-4">
        {newestFirst && newRow}
        {entries.map((entry, i) => {
          const starts = entries[i - 1]?.date !== entry.date;
          const day = starts ? logged.filter((e) => e.date === entry.date) : [];
          // a meal can have several rows, and its first one says that it is balanced
          const isFirst = starts || entries[i - 1].meal !== entry.meal;
          const balanced = isFirst && mainMeals.includes(entry.meal) && isBalanced(logged.filter((e) => e.date === entry.date && e.meal === entry.meal));
          return <FoodRow key={entry.id} entry={entry} info={info} starts={starts} ends={entries[i + 1]?.date !== entry.date} dayRice={day.reduce((sum, e) => sum + e.rice, 0)} balanced={balanced} onDelete={() => remove(entry)} />;
        })}
        {children && <li className="row">{children}</li>}
        {!newestFirst && newRow}
      </ul>
      <div role="status" className="min-h-8 pt-1 text-sm text-muted">
        {added && <>Added {added.dish}{added.date !== now && `, ${longDate(added.date)}`}.{!isShown && <> <Link href={`/food?${new URLSearchParams(filterQuery(monthFilter(added.date.slice(0, 7))))}`} className="link">See it in {formatDate(added.date, { month: "long", year: "numeric" })}</Link></>}</>}
        {deleted && <>Deleted {deleted.dish}.<button onClick={undo} disabled={pending} className="text-button">Undo</button></>}
      </div>
      <ErrorText>{error}</ErrorText>
    </>
  );
}

// a click on a cell opens the row for changes, with the focus in that cell
function FoodRow({ entry, info, starts, ends, dayRice, balanced, onDelete }: { entry: Entry; info: FormInfo; starts: boolean; ends: boolean; dayRice: number; balanced: boolean; onDelete: () => void }) {
  const [field, setField] = useState<FoodField>();
  const [focusBack, setFocusBack] = useState(false);
  function close(byKeyboard: boolean) { setFocusBack(byKeyboard); setField(undefined); }

  const line = ends ? "border-b border-control-border" : "border-b border-line";
  // on a phone, each day has its own line with the date and the rice
  const day = starts && <div className="flex items-baseline justify-between gap-3 pt-5 pb-1 text-sm font-semibold lg:hidden"><span>{formatDate(entry.date, { weekday: "short", month: "long", day: "numeric", year: "numeric" })}</span>{dayRice > 0 && <span className="font-normal text-muted">{cups(dayRice)} of rice</span>}</div>;
  if (field) return <li className={line}>{day}<FoodForm entry={entry} info={info} date={entry.date} focus={field} onSaved={(_, left) => close(!left)} onLeave={close} onDelete={onDelete} /></li>;
  return (
    <li className={line}>
      {day}
      <div onClick={(e) => setField(((e.target as HTMLElement).closest<HTMLElement>("[data-field]")?.dataset.field ?? "dish") as FoodField)} className="food-row group cursor-pointer items-center py-1.5 text-sm hover:bg-sidebar lg:items-stretch lg:py-0">
        <span data-field="date" className={`hidden px-2 py-1.5 lg:block ${starts ? "font-medium" : "text-muted opacity-0 group-hover:opacity-100"}`}>{longDate(entry.date)}</span>
        <span data-field="meal" className="expense-cell text-muted max-lg:order-1 lg:px-2 lg:py-1.5 lg:text-ink">{entry.meal}</span>
        <div className="expense-cell min-w-0 lg:px-2 lg:py-1.5"><button autoFocus={focusBack} aria-label={`Edit ${entry.dish}, ${entry.meal}, ${longDate(entry.date)}`} className="cursor-pointer text-left wrap-anywhere max-lg:min-h-11 max-lg:text-base">{entry.dish}</button>{entry.note && <p className="text-xs text-muted">{entry.note}</p>}</div>
        <span data-field="rice" className="expense-cell text-right tabular-nums max-lg:hidden lg:px-2 lg:py-1.5">{entry.rice ? formatNumber(entry.rice) : ""}</span>
        <div className="expense-cell max-lg:order-2 max-lg:col-span-2 lg:px-2 lg:py-1.5"><FoodTags items={entry.items} rice={entry.rice ? `${cups(entry.rice)} of rice` : ""} balanced={balanced} /></div>
      </div>
    </li>
  );
}

const cups = (rice: number) => `${formatNumber(rice)} ${rice === 1 ? "cup" : "cups"}`;
