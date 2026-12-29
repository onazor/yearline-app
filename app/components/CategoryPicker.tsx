"use client";

import { useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { Category } from "@/lib/budget";
import { CategoryTag } from "./CategoryTag";

// type to find a category, or to create a new one, as in Notion
export function CategoryPicker({ categories, value, label, autoFocus }: { categories: Category[]; value: string; label: string; autoFocus?: boolean }) {
  const list = useId();
  const input = useRef<HTMLInputElement>(null);
  const [chosen, setChosen] = useState({ name: value, isNew: false });
  // what is typed right now, or null when nothing was typed since the last choice
  const [typed, setTyped] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(0);

  const search = (typed ?? "").trim().toLowerCase();
  const starts = (c: Category) => c.name.toLowerCase().startsWith(search);
  const found = categories.filter((c) => c.name.toLowerCase().includes(search)).sort((a, b) => Number(starts(b)) - Number(starts(a)));
  const canCreate = search !== "" && !categories.some((c) => c.name.toLowerCase() === search);
  const options = [...found.map((c) => ({ name: c.name, isNew: false, color: c.color, icon: c.icon })), ...(canCreate ? [{ name: typed!.trim(), isNew: true, color: "plain" as const, icon: undefined }] : [])];

  const current = categories.find((c) => c.name === chosen.name);

  function show() {
    setOpen(true);
    setSelected(Math.max(0, categories.findIndex((c) => c.name === chosen.name)));
  }
  function choose(option: { name: string; isNew: boolean }) {
    setChosen({ name: option.name, isNew: option.isNew });
    setTyped(null);
    setOpen(false);
  }
  // leaving the field takes the marked category, but never creates one
  function leave() {
    if (search && options[selected] && !options[selected].isNew) choose(options[selected]);
    setTyped(null);
    setOpen(false);
  }

  function handleKey(event: React.KeyboardEvent) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) return show();
      setSelected(Math.min(options.length - 1, Math.max(0, selected + (event.key === "ArrowDown" ? 1 : -1))));
    }
    if (event.key === "Escape" && open) { event.stopPropagation(); setTyped(null); setOpen(false); }
    // Enter takes the category and saves the row, because it is the last field
    if (event.key === "Enter" && open && options[selected]) {
      event.preventDefault();
      flushSync(() => choose(options[selected]));
      input.current?.form?.requestSubmit();
    }
  }

  return (
    <div className="relative h-full">
      <input ref={input} name="category" required autoFocus={autoFocus} value={typed ?? chosen.name} onChange={(e) => { setTyped(e.target.value); setOpen(true); setSelected(0); }} onFocus={(e) => { e.target.select(); show(); }} onClick={() => { if (!open) show(); }} onBlur={leave} onKeyDown={handleKey} role="combobox" aria-expanded={open} aria-controls={list} aria-activedescendant={open && options[selected] ? `${list}-${selected}` : undefined} aria-label={label} placeholder="Category" autoComplete="off" className={`peer field cell-field ${chosen.name ? "lg:opacity-0 lg:focus:opacity-100" : ""}`} />
      {/* the chosen category is a tag as in the other rows, until the field has the focus */}
      {chosen.name && <span aria-hidden className="pointer-events-none absolute inset-0 flex items-center px-2 peer-focus:hidden max-lg:hidden"><CategoryTag name={chosen.name} color={current?.color ?? "plain"} icon={current?.icon} /></span>}
      {chosen.isNew && <input type="hidden" name="create" value="1" />}
      {open && (
        <div ref={(element) => element?.scrollIntoView({ block: "nearest" })} className="absolute top-full right-0 left-0 z-20 mt-1 min-w-52 scroll-mb-4 rounded-md border border-line bg-paper p-1.5 shadow-lg">
          <p className="px-2 py-1 text-xs text-muted">Select an option or create one</p>
          <ul id={list} role="listbox" aria-label="Categories" className="max-h-64 overflow-y-auto">
            {options.map((option, i) => (
              // the press must not move the focus away from the field
              <li key={option.name} id={`${list}-${i}`} role="option" aria-selected={i === selected} ref={(element) => { if (i === selected) element?.scrollIntoView({ block: "nearest" }); }} onMouseDown={(e) => e.preventDefault()} onClick={() => choose(option)} className={`flex min-h-11 cursor-pointer items-center gap-1.5 rounded-md px-2 text-sm hover:bg-hover desk:min-h-7.5 ${i === selected ? "bg-hover" : ""}`}>
                {option.isNew && "Create"}<CategoryTag name={option.name} color={option.color} icon={option.icon} />
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
