"use client";

import { useRef, useState } from "react";
import { hideItem, saveFood } from "@/app/food/actions";
import { allItems, findItems, isHidden, isSameWord, itemGroups, itemName, mainMeals, mealParts, meals, nextMeal, readItems, readMeal, withOwn } from "@/lib/food";
import { formatDate } from "@/lib/format";
import type { foodEntries } from "@/lib/schema";
import { ErrorText } from "./ErrorText";
import { FoodTags } from "./FoodTags";
import { useLeaveRow } from "./useLeaveRow";
import { useSave } from "./useSave";
import { CheckIcon, Icon, PlusIcon } from "./Icon";

export type Entry = typeof foodEntries.$inferSelect;
export type KnownDish = Pick<Entry, "dish" | "rice" | "items">;
export type FoodField = "date" | "meal" | "dish" | "rice";

// what every form of the page needs: logged has all entries of the days on the page, also the ones that the filters hide, and known has the dishes as they were logged the last time
export type FormInfo = Lists & { now: string; hour: number; logged: Entry[]; known: Map<string, KnownDish> };
// what the owner changed in the lists: added and removed words of "What is in it", and added meals. counted has the habits that count a word
export type Lists = { own: string[]; ownMeals: string[]; hidden: string[]; counted: Record<string, string[]> };

// scrolls to a list that opens under the end of the page
const scrollTo = (list: HTMLElement | null) => list?.scrollIntoView({ block: "nearest" });

// one row of the food log as a form. What is in a dish comes from its name, or from the last time it was logged, and can be changed
export function FoodForm({ entry, info, date: startDate, focus, onSaved, onLeave, onDelete }: { entry?: Entry; info: FormInfo; date: string; focus?: FoodField; onSaved: (form: FormData, left: boolean) => void; onLeave?: (byKeyboard: boolean) => void; onDelete?: () => void }) {
  const { now, hour, logged, own, ownMeals, hidden, counted, known } = info;
  const form = useRef<HTMLFormElement>(null);
  const { error, pending, save } = useSave();
  const { leave, takeLeft } = useLeaveRow(form, pending, onLeave);
  const [date, setDate] = useState(startDate);
  const [chosenMeal, setMeal] = useState<string | undefined>(entry?.meal);
  // a new meal is typed in place of the list, and leaving it empty keeps the meal from before
  const [typedMeal, setTypedMeal] = useState<string>();
  const [dish, setDish] = useState(entry?.dish ?? "");
  const [typedRice, setRice] = useState<string | undefined>(entry && String(entry.rice));
  const [note, setNote] = useState(entry?.note ?? "");
  const [open, setOpen] = useState(false);
  // the category that gets a new word
  const [adding, setAdding] = useState({ group: "", isOpen: false });
  const [typedItem, setTypedItem] = useState("");
  // the list can also remove words
  const [removing, setRemoving] = useState(false);
  const [removed, setRemoved] = useState<string>();
  const list = useSave();
  const itemsButton = useRef<HTMLButtonElement>(null);

  const meal = (typedMeal && readMeal(typedMeal, ownMeals)) || (chosenMeal ?? nextMeal(date === now, hour, logged.filter((e) => e.date === date).map((e) => e.meal)));
  const usual = known.get(dish.trim().toLowerCase());
  // water is not copied from the last time, because it depends on the day
  const found = findItems(dish, meal);
  const guessed = !dish.trim() ? [] : (usual?.items.filter((item) => item !== "Water" || found.includes(item)) ?? found).filter((item) => !isHidden(item, hidden));
  // only what was ticked or unticked by hand, so the rest keeps following the name of the dish
  const [changes, setChanges] = useState<Record<string, boolean>>(() => (entry ? Object.fromEntries([...allItems, ...own].map((item) => [item, entry.items.includes(item)] as const).filter(([item, isIn]) => isIn !== guessed.includes(item))) : {}));
  // a word that was typed in another category shows only there
  const added = Object.keys(changes).filter((item) => !allItems.includes(item) && !own.includes(item));
  const everyName = [...allItems, ...own.filter((item) => !added.some((a) => isSameWord(a, item))), ...added];
  // a removed word still shows in an entry that has it
  const names = everyName.filter((item) => !isHidden(item, hidden) || changes[item] || entry?.items.includes(item));
  const items = names.filter((item) => changes[item] ?? guessed.includes(item));
  const rice = typedRice ?? (usual ? String(usual.rice) : "");
  const set = (item: string, isIn: boolean) => setChanges({ ...changes, [item]: isIn });

  // one question at most, about what the name of a dish often misses
  const others = logged.filter((e) => e.date === date && e.meal === meal && e.id !== entry?.id);
  const parts = mealParts([...others, { date, meal, rice: Number(rice) || 0, items }]);
  const question = !dish.trim() ? null
    : mainMeals.includes(meal) && !isHidden("Vegetables", hidden) && !items.includes("Vegetables") && parts.carbs && parts.protein && !parts.vegetables ? { item: "Vegetables", label: "It had a vegetable", text: "Only a vegetable is missing for a balanced meal." }
    : (items.includes("Coffee") || items.includes("Tea")) && !items.includes("Sugary drink") && changes["Sugary drink"] === undefined && !isHidden("Sugary drink", hidden) ? { item: "Sugary drink", label: "It had sugar", text: "" } : null;

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (pending) return;
    const data = new FormData(form.current!);
    const byLeaving = takeLeft();
    save(() => saveFood(entry?.id ?? null, data), () => onSaved(data, byLeaving));
  }
  // adds the typed words to their category, and ticks them. A removed word is back in the list then
  function addTyped() {
    const typed = readItems(typedItem, adding.group);
    const kept = Object.entries(changes).filter(([item]) => !typed.some((t) => isSameWord(t, item)));
    setChanges(Object.fromEntries([...kept, ...typed.map((item) => [item, true] as const)]));
    setTypedItem("");
    const back = typed.filter((item) => isHidden(item, hidden));
    if (back.length) list.save(async () => { for (const item of back) await hideItem(item, false); });
  }
  function remove(item: string) {
    list.save(() => hideItem(item, true), () => { setRemoved(item); setChanges((all) => (entry?.items.includes(item) ? all : Object.fromEntries(Object.entries(all).filter(([name]) => name !== item)))); });
  }
  const putBack = (item: string) => list.save(() => hideItem(item, false), () => setRemoved(undefined));
  function closeItems() { setOpen(false); setRemoving(false); setRemoved(undefined); setAdding({ group: "", isOpen: false }); itemsButton.current?.focus(); }
  const box = (item: string, isFirst = false) => <label key={item} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-md px-1 text-sm wrap-anywhere hover:bg-hover desk:min-h-7"><input type="checkbox" autoFocus={isFirst} checked={items.includes(item)} onChange={(e) => set(item, e.target.checked)} className="size-4 shrink-0 accent-action" />{itemName(item)}</label>;
  // in place of the boxes, to remove a word or to put it back
  const wordButton = (item: string, label: string, path: string, onClick: () => void) => <button key={item} type="button" onClick={onClick} disabled={list.pending} aria-label={label} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-md px-1 text-left text-sm wrap-anywhere hover:bg-hover desk:min-h-7"><Icon path={path} className="size-4" />{itemName(item)}</button>;

  const name = entry?.dish ?? "new entry";
  return (
    <form ref={form} onSubmit={submit} onKeyDown={(e) => { if (e.key === "Escape") onLeave?.(true); }} onBlur={(e) => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) leave(); }} className="relative -mx-2 bg-sidebar px-2 py-2 lg:mx-0 lg:p-0">
      <div className="food-row gap-2 lg:gap-0">
        <div className="relative order-2 lg:order-none">
          <input type="date" name="date" required value={date} onChange={(e) => setDate(e.target.value)} autoFocus={focus === "date"} min="2000-01-01" max="2099-12-31" aria-label={`Date, ${name}`} className={`peer field cell-field ${date ? "lg:opacity-0 lg:focus:opacity-100" : ""}`} />
          {/* the date is written as in the other rows, until the field has the focus */}
          {date && <span aria-hidden className="pointer-events-none absolute inset-0 flex items-center px-2 text-sm font-medium peer-focus:hidden max-lg:hidden">{formatDate(date, { month: "long", day: "numeric", year: "numeric" })}</span>}
        </div>
        <div className="expense-cell order-1 lg:order-none">
          {typedMeal === undefined ? (
            <select value={meal} onChange={(e) => { if (e.target.value === "+") setTypedMeal(""); else setMeal(e.target.value); }} autoFocus={focus === "meal"} aria-label={`Meal, ${name}`} className="field cell-field lg:px-1">{[...meals, ...ownMeals].map((m) => <option key={m}>{m}</option>)}<option value="+">+ Add a meal</option></select>
          ) : <input autoFocus value={typedMeal} onChange={(e) => setTypedMeal(e.target.value)} onBlur={() => { if (!typedMeal.trim()) setTypedMeal(undefined); }} onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); setTypedMeal(undefined); } }} maxLength={20} placeholder="New meal" aria-label={`New meal, ${name}`} autoComplete="off" className="field cell-field placeholder:text-muted" />}
          <input type="hidden" name="meal" value={meal} />
        </div>
        <div className="expense-cell order-3 max-lg:col-span-2 lg:order-none"><input id={entry ? undefined : "new-food"} name="dish" required value={dish} onChange={(e) => setDish(e.target.value)} autoFocus={focus === "dish"} placeholder="Add a dish or drink" aria-label={`Dish, ${name}`} autoComplete="off" className="field cell-field" /></div>
        <div className="expense-cell order-4 max-lg:col-span-2 max-lg:flex max-lg:items-center max-lg:gap-3 lg:order-none"><span className="shrink-0 text-sm text-muted lg:hidden">Cups of rice</span><input name="rice" value={rice} onChange={(e) => setRice(e.target.value)} onFocus={(e) => e.target.select()} autoFocus={focus === "rice"} inputMode="decimal" placeholder="0" aria-label={`Cups of rice, ${name}`} autoComplete="off" className="field cell-field tabular-nums lg:text-right" /></div>
        <div className="expense-cell relative order-5 max-lg:col-span-2 lg:order-none">
          <button ref={itemsButton} type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" aria-expanded={open} className="flex min-h-11 w-full cursor-pointer items-center rounded-md px-2 py-1 text-left text-sm hover:bg-hover max-lg:border max-lg:border-control-border max-lg:bg-paper lg:h-full lg:min-h-9 lg:rounded-none lg:-outline-offset-2">
            {items.length ? <FoodTags items={items} /> : <span className="text-muted">{dish.trim() ? "Nothing found, choose" : "Filled in from the name"}</span>}<span className="sr-only">Change what is in it, {name}</span>
          </button>
          {open && (
            <>
              {/* a click anywhere else closes the list */}
              <div className="fixed inset-0 z-10" onClick={() => { addTyped(); closeItems(); }} />
              <div ref={scrollTo} role="dialog" aria-label="What is in it" onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); closeItems(); } }} className="absolute top-full right-0 z-20 mt-1 flex max-h-[60vh] w-88 max-w-[calc(100vw-2rem)] flex-col rounded-md border border-line bg-paper shadow-lg">
                <div className="min-h-0 overflow-y-auto p-3">
                  {withOwn(names.filter((item) => !allItems.includes(item))).map(([group, words], g) => (
                    <fieldset key={group} className="mb-2">
                      <legend className="text-xs text-muted">{group}</legend>
                      <div className="grid grid-cols-2">
                        {words.filter((item) => (removing ? !isHidden(item, hidden) : names.includes(item))).map((item, i) => (removing ? wordButton(item, `Remove ${itemName(item)}`, "M6 6l12 12M18 6L6 18", () => remove(item)) : box(item, !g && !i)))}
                        {!removing && group in itemGroups && (adding.isOpen && adding.group === group ? (
                          <div className="col-span-2 flex gap-2 py-1">
                            <input autoFocus value={typedItem} onChange={(e) => setTypedItem(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addTyped(); } if (e.key === "Escape") { e.stopPropagation(); setTypedItem(""); setAdding({ group, isOpen: false }); } }} maxLength={60} placeholder={`Add to ${group}`} aria-label={`New word in ${group}`} autoComplete="off" className="field min-w-0 placeholder:text-muted" />
                            <button type="button" onClick={addTyped} disabled={!typedItem.trim()} aria-label="Add this word" className="button shrink-0">Add</button>
                          </div>
                        ) : <button type="button" autoFocus={adding.group === group} onClick={() => { addTyped(); setAdding({ group, isOpen: true }); }} aria-label={`Add to ${group}`} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-md px-1 text-left text-sm text-muted [--icon:currentColor] hover:bg-hover hover:text-ink desk:min-h-7"><PlusIcon />Add</button>)}
                      </div>
                    </fieldset>
                  ))}
                  {removing && everyName.some((item) => isHidden(item, hidden)) && (
                    <fieldset>
                      <legend className="text-xs text-muted">Removed, click to put back</legend>
                      <div className="grid grid-cols-2">{everyName.filter((item) => isHidden(item, hidden)).map((item) => wordButton(item, `Put back ${itemName(item)}`, "M12 5v14M5 12h14", () => putBack(item)))}</div>
                    </fieldset>
                  )}
                  {!removing && <label className="label">Note, optional<input value={note} onChange={(e) => setNote(e.target.value)} autoComplete="off" className="field text-ink" /></label>}
                </div>
                {/* always visible under the list */}
                <div className="border-t border-line p-3">
                  {removing ? (
                    <>
                      <div role="status" className="pb-2 text-sm text-muted">{removed ? <>Removed {itemName(removed)}. Earlier entries keep it.{counted[removed]?.length > 0 && ` New entries no longer count for the habit ${counted[removed].join(" and ")}.`}<button key={removed} type="button" autoFocus onClick={() => putBack(removed)} className="text-button">Undo</button></> : "Click what you never use. Earlier entries keep it."}</div>
                      <button key={removed} type="button" autoFocus={!removed} onClick={() => { setRemoving(false); setRemoved(undefined); }} className="button w-full">Back to the list</button>
                    </>
                  ) : (
                    <div className="flex gap-2">
                      <button type="button" onClick={() => { addTyped(); setAdding({ group: "", isOpen: false }); setRemoving(true); }} className="text-button shrink-0">Remove from list</button>
                      <button type="button" onClick={() => { addTyped(); closeItems(); }} className="button flex-1">Done</button>
                    </div>
                  )}
                  <ErrorText>{list.error}</ErrorText>
                </div>
              </div>
            </>
          )}
          <input type="hidden" name="note" value={note} />
          {items.map((item) => <input key={item} type="hidden" name="item" value={item} />)}
        </div>
      </div>
      {(entry || dish.trim()) && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm max-lg:pt-2 lg:border-t lg:border-line lg:px-2 lg:py-1">
          {question && <div className="flex flex-wrap items-center gap-x-3">{question.text && <span className="text-muted">{question.text}</span>}<label className="flex min-h-11 cursor-pointer items-center gap-2 desk:min-h-8"><input type="checkbox" checked={false} onChange={() => set(question.item, true)} className="size-4 accent-action" />{question.label}</label></div>}
          <div className="ml-auto flex items-center gap-1 max-lg:basis-full">
            {onDelete && <button type="button" onClick={onDelete} disabled={pending} aria-label={`Delete ${name}`} className="text-button">Delete</button>}
            {onLeave && <button type="button" onClick={() => onLeave(true)} className="text-button">Cancel</button>}
            <button disabled={pending} className="button button-primary max-lg:flex-1">{entry ? <CheckIcon /> : <PlusIcon />}{entry ? "Save" : "Add"}</button>
          </div>
        </div>
      )}
      {error && <div className="lg:px-2 lg:pb-2"><ErrorText>{error}</ErrorText></div>}
    </form>
  );
}
