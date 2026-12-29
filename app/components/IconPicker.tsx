"use client";

import { useRef, useState } from "react";
import { categoryIcons } from "@/lib/category-icons";
import { ExpenseCategoryIcon } from "./CategoryTag";

// a button with the icon of a category, which opens all icons to choose from
export function IconPicker({ value, startsOpen }: { value: string; startsOpen?: boolean }) {
  const [icon, setIcon] = useState(value);
  const [open, setOpen] = useState(startsOpen ?? false);
  const button = useRef<HTMLButtonElement>(null);

  function close() {
    setOpen(false);
    button.current?.focus();
  }

  return (
    <div className="relative" onKeyDown={(e) => { if (e.key === "Escape" && open) { e.stopPropagation(); close(); } }}>
      <input type="hidden" name="icon" value={icon} />
      <button ref={button} type="button" onClick={() => setOpen(!open)} aria-haspopup="dialog" aria-expanded={open} aria-label={`Icon, ${icon}`} title="Choose an icon" className="flex size-11 cursor-pointer items-center justify-center rounded-md hover:bg-hover lg:size-10"><ExpenseCategoryIcon icon={icon} /></button>
      {open && <>
        {/* a click anywhere else closes the icons */}
        <div className="fixed inset-0 z-10" onClick={close} />
        <div role="dialog" aria-label="Choose an icon" className="absolute top-full left-0 z-20 mt-1 grid w-max grid-cols-6 gap-0.5 rounded-md border border-line bg-paper p-1.5 shadow-lg sm:grid-cols-8">
          {Object.keys(categoryIcons).map((name) => <button key={name} type="button" autoFocus={name === icon} onClick={() => { setIcon(name); close(); }} aria-label={name} aria-pressed={name === icon} title={name} className={`flex size-11 cursor-pointer items-center justify-center rounded-md hover:bg-hover desk:size-9 ${name === icon ? "bg-hover ring-1 ring-control-border" : ""}`}><ExpenseCategoryIcon icon={name} /></button>)}
        </div>
      </>}
    </div>
  );
}
