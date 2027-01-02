"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { startTransition, useRef, useState } from "react";
import type { Category } from "@/lib/budget";
import { columns, filterQuery, filterText, isReady, operators, periods, periodText, propertyNames, startFilters, startIncome, type Filter, type FilterSet, type Property, type Table } from "@/lib/filters";
import { itemName, meals, withOwn } from "@/lib/food";
import { CategoryTag } from "./CategoryTag";
import { Icon } from "./Icon";

const icons: Record<Property, string> = {
  date: "M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM3 10h18M8 3v4M16 3v4",
  expense: "M2.5 18L7.5 6l5 12M4.2 14h6.6M18 11a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM21.5 11v7",
  work: "M5 7h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2zM8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18",
  amount: "M9.5 4l-2 16M16.5 4l-2 16M4.5 9h16M3.5 15h16",
  category: "M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01",
  meal: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2",
  dish: "M2.5 18L7.5 6l5 12M4.2 14h6.6M18 11a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM21.5 11v7",
  rice: "M9.5 4l-2 16M16.5 4l-2 16M4.5 9h16M3.5 15h16",
  items: "M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01",
};
const start: Record<Property, string> = { date: "in", expense: "contains", work: "contains", amount: "is", category: "is", meal: "is", dish: "contains", rice: "is", items: "is" };
const monthNames = Array.from({ length: 12 }, (_, i) => new Date(Date.UTC(2027, i)).toLocaleDateString("en-US", { month: "long", timeZone: "UTC" }));

// filters like the ones in Notion: "+ Filter" adds one for any column, and each one opens to be changed. children is the button for the order
export function TableFilters({ table, current, categories = [], ownItems = [], ownMeals = [], years, children }: { table: Table; current: FilterSet; categories?: Category[]; ownItems?: string[]; ownMeals?: string[]; years: number[]; children: React.ReactNode }) {
  const first = table === "income" ? startIncome : startFilters;
  const router = useRouter();
  const pathname = usePathname();
  const query = useSearchParams();
  const area = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [{ filters, any }, setShown] = useState(current);
  // the number of the open filter, or "new" for the list of columns
  const [open, setOpen] = useState<number | "new">();
  const [text, setText] = useState("");

  // follows the address after a link or the back button, but not while a filter is being changed
  const currentText = String(new URLSearchParams(filterQuery(current)));
  const [seen, setSeen] = useState(currentText);
  if (currentText !== seen) {
    setSeen(currentText);
    if (open === undefined) setShown(current);
  }

  // typing waits a moment before the table is loaded again. The last filters are kept in a cookie for the next visit
  function change(next: FilterSet, wait = 0) {
    setShown(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const kept = [...query].filter(([name]) => !["filter", "match", "q", "all", "new"].includes(name));
      const all = filterQuery(next);
      document.cookie = `${table}-filters=${encodeURIComponent(String(new URLSearchParams(all)))}; path=/; max-age=31536000; samesite=lax`;
      startTransition(() => router.replace(`${pathname}?${new URLSearchParams([...kept, ...all])}`, { scroll: false }));
    }, wait);
  }
  const update = (i: number, filter: Filter, wait?: number) => change({ filters: filters.map((f, n) => (n === i ? filter : f)), any }, wait);

  function close() {
    area.current?.querySelector<HTMLElement>("[aria-expanded=true]")?.focus();
    setOpen(undefined);
    setText("");
  }
  function add(property: Property) {
    change({ filters: [...filters, { property, operator: start[property], value: property === "date" ? "this-month" : "" }], any });
    setText("");
    setOpen(filters.length);
  }
  function remove(i: number) {
    change({ filters: filters.filter((_, n) => n !== i), any: any && filters.length > 2 });
    setOpen(undefined);
    area.current?.querySelector<HTMLElement>("[data-add]")?.focus();
  }

  const found = columns[table].filter((p) => propertyNames[p].toLowerCase().includes(text.trim().toLowerCase()));
  const popup = "absolute top-full left-0 z-20 mt-1 rounded-md border border-line bg-paper p-2 shadow-lg max-sm:right-0";

  return (
    <div ref={area} role="group" aria-label="Filters" className="relative flex flex-wrap items-center gap-2 max-sm:basis-full" onKeyDown={(e) => { if (e.key === "Escape") close(); }}>
      {/* a click anywhere else closes the open filter */}
      {open !== undefined && <div className="fixed inset-0 z-10" onClick={close} />}
      {children}
      {filters.length > 1 && (
        <select value={any ? "any" : "all"} onChange={(e) => change({ filters, any: e.target.value === "any" })} aria-label="Which filters must match" className="field w-auto rounded-full text-muted">
          <option value="all">Match all</option>
          <option value="any">Match any</option>
        </select>
      )}
      {filters.map((filter, i) => (
        <div key={i} className="sm:relative">
          <button onClick={() => setOpen(i)} aria-haspopup="dialog" aria-expanded={open === i} className={`filter max-w-64 ${isReady(filter) ? "filter-on" : ""}`}><span className="truncate">{filterText(filter, categories)}</span><svg aria-hidden viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" className="size-3 shrink-0"><path d="M3 4.5l3 3 3-3" /></svg></button>
          {open === i && (
            <div role="dialog" aria-label={`${propertyNames[filter.property]} filter`} className={`${popup} sm:w-72`}>
              <div className="flex items-center gap-2">
                <span className="shrink-0 pl-1 text-sm text-muted">{propertyNames[filter.property]}</span>
                <select autoFocus={filter.property === "date"} value={filter.operator} onChange={(e) => update(i, changeOperator(filter, e.target.value))} aria-label="Condition" className="field w-auto min-w-0">
                  {/* only old expenses can be without a date */}
                  {Object.entries(operators[filter.property]).filter(([id]) => table === "expense" || id !== "empty").map(([id, name]) => <option key={id} value={id}>{name}</option>)}
                </select>
                <button onClick={() => remove(i)} aria-label={`Delete filter, ${filterText(filter, categories)}`} className="text-button ml-auto">Delete</button>
              </div>
              <div className="mt-2"><FilterValue filter={filter} categories={categories} ownItems={ownItems} ownMeals={ownMeals} years={years} onChange={(value, wait) => update(i, { ...filter, value }, wait)} onDone={close} /></div>
            </div>
          )}
        </div>
      ))}
      <div className="sm:relative">
        <button data-add onClick={() => setOpen("new")} aria-haspopup="dialog" aria-expanded={open === "new"} className="filter border-transparent"><span aria-hidden>+</span>Filter</button>
        {open === "new" && (
          <div role="dialog" aria-label="Add a filter" className={`${popup} sm:w-60`}>
            <input autoFocus value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && found[0]) { e.preventDefault(); add(found[0]); } }} placeholder="Filter by..." aria-label="Filter by" autoComplete="off" className="field" />
            <div className="mt-1.5">
              {found.map((p) => <button key={p} onClick={() => add(p)} className="flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-md px-2 text-sm hover:bg-hover desk:min-h-8"><Icon path={icons[p]} />{propertyNames[p]}</button>)}
              {!found.length && <p className="px-2 py-1.5 text-sm text-muted">No column has this name.</p>}
            </div>
          </div>
        )}
      </div>
      {currentText !== String(new URLSearchParams(filterQuery(first))) && <button onClick={() => change(first)} className="text-button">Reset</button>}
    </div>
  );
}

// the value stays when it still makes sense, so "is before" can become "is after" without choosing the date again
function changeOperator(filter: Filter, operator: string): Filter {
  const kind = (name: string) => (["in", "between", "empty"].includes(name) ? name : "day");
  if (filter.property !== "date" || kind(operator) === kind(filter.operator)) return { ...filter, operator };
  return { ...filter, operator, value: operator === "in" ? "this-month" : "" };
}

function FilterValue({ filter, categories, ownItems, ownMeals, years, onChange, onDone }: { filter: Filter; categories: Category[]; ownItems: string[]; ownMeals: string[]; years: number[]; onChange: (value: string, wait?: number) => void; onDone: () => void }) {
  const { property, operator, value } = filter;
  const name = propertyNames[property];

  if (property === "category" || property === "meal" || property === "items") {
    const chosen = value.split(",").filter(Boolean);
    const toggle = (id: string) => onChange((chosen.includes(id) ? chosen.filter((c) => c !== id) : [...chosen, id]).join(","));
    const box = (id: string, label: React.ReactNode, isFirst: boolean) => (
      <label key={id} className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-md px-2 text-sm hover:bg-hover desk:min-h-7.5">
        <input type="checkbox" autoFocus={isFirst} checked={chosen.includes(id)} onChange={() => toggle(id)} className="size-4 shrink-0 accent-action" />{label}
      </label>
    );
    return (
      <div className="max-h-72 overflow-y-auto">
        {property === "category" && categories.map((c, i) => box(String(c.id), <CategoryTag name={c.name} color={c.color} icon={c.icon} />, i === 0))}
        {property === "meal" && [...meals, ...ownMeals].map((meal, i) => box(meal, meal, i === 0))}
        {property === "items" && withOwn(ownItems).map(([group, names], g) => <fieldset key={group} className="mb-2"><legend className="px-2 text-xs text-muted">{group}</legend>{names.map((item, i) => box(item, itemName(item), !g && !i))}</fieldset>)}
      </div>
    );
  }

  if (property !== "date") return <input autoFocus value={value} onChange={(e) => onChange(e.target.value, 300)} onKeyDown={(e) => { if (e.key === "Enter") onDone(); }} inputMode={property === "amount" || property === "rice" ? "decimal" : undefined} placeholder={property === "amount" ? "Type an amount" : property === "rice" ? "Type the cups of rice" : "Type a value"} aria-label={`${name} value`} autoComplete="off" className="field" />;

  if (operator === "empty") return null;
  const dateField = (label: string, date: string, set: (date: string) => void) => <input type="date" value={date} onChange={(e) => set(e.target.value)} min="2000-01-01" max="2099-12-31" aria-label={label} className="field" />;
  if (operator === "between") {
    const [from = "", to = ""] = value.split("~");
    return <div className="grid gap-2">{dateField("From", from, (date) => onChange(`${date}~${to}`))}{dateField("To", to, (date) => onChange(`${from}~${date}`))}</div>;
  }
  if (operator !== "in") return dateField("Date value", value, (date) => onChange(date));

  // one of the ready periods, or any month or year
  const [year, month = ""] = /^\d/.test(value) ? value.split("-") : ["", ""];
  return (
    <div className="grid gap-2">
      <select value={year ? "other" : value} onChange={(e) => onChange(e.target.value === "other" ? String(years[0]) : e.target.value)} aria-label="Period" className="field">
        {Object.keys(periods).map((id) => <option key={id} value={id}>{periodText(id)}</option>)}
        <option value="other">Another month or year</option>
      </select>
      {year && (
        <div className="flex gap-2">
          <select value={month} onChange={(e) => onChange(e.target.value ? `${year}-${e.target.value}` : year)} aria-label="Month" className="field">
            <option value="">Whole year</option>
            {monthNames.map((m, i) => <option key={m} value={String(i + 1).padStart(2, "0")}>{m}</option>)}
          </select>
          <select value={year} onChange={(e) => onChange(month ? `${e.target.value}-${month}` : e.target.value)} aria-label="Year" className="field">
            {[...new Set([Number(year), ...years])].sort((a, b) => b - a).map((y) => <option key={y}>{y}</option>)}
          </select>
        </div>
      )}
    </div>
  );
}
