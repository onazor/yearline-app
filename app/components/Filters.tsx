"use client";

import { usePathname, useRouter } from "next/navigation";
import { startTransition, useOptimistic, useRef, useState } from "react";
import { categories } from "@/lib/schema";
import { CategoryName } from "./CategoryName";
import { StatusTag } from "./StatusTag";

export type Selected = { category: string[]; status: string[] };
type Name = keyof Selected;

const statuses = ["On track", "Behind", "Not started", "Done", "Paused", "Dropped"];

// the filters are saved in the URL, so a filtered page can be bookmarked
export function Filters({ selected }: { selected: Selected }) {
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState<Name | "">("");
  // shows a tick right away, while the page loads the filtered goals
  const [shown, setShown] = useOptimistic(selected);
  const buttons = useRef<Partial<Record<Name, HTMLButtonElement | null>>>({});

  function change(next: Selected) {
    const query = new URLSearchParams(Object.entries(next).filter(([, values]) => values.length).map(([name, values]) => [name, values.join(",")]));
    startTransition(() => {
      setShown(next);
      router.replace(query.size ? `${pathname}?${query}` : pathname, { scroll: false });
    });
  }

  const toggle = (name: Name, value: string) => change({ ...shown, [name]: shown[name].includes(value) ? shown[name].filter((v) => v !== value) : [...shown[name], value] });
  const close = () => { if (open) buttons.current[open]?.focus(); setOpen(""); };

  function filter(name: Name, label: string, options: readonly string[], option: (value: string) => React.ReactNode) {
    const values = shown[name];
    const text = !values.length ? label : `${label}: ${values[0]}${values.length > 1 ? ` +${values.length - 1}` : ""}`;
    return (
      <div className="sm:relative">
        <button ref={(element) => { buttons.current[name] = element; }} onClick={() => setOpen(name)} aria-haspopup="dialog" aria-expanded={open === name} className={`filter ${values.length ? "filter-on" : ""}`}>
          {text}<svg aria-hidden viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" className="size-3"><path d="M3 4.5l3 3 3-3" /></svg>
        </button>
        {open === name && (
          <div role="dialog" aria-label={`Filter by ${label.toLowerCase()}`} className="absolute top-full left-0 z-20 mt-1 w-56 rounded-md border border-line bg-paper p-1.5 shadow-lg">
            {options.map((value, i) => (
              <label key={value} className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-md px-2 text-sm hover:bg-hover desk:min-h-8">
                <input type="checkbox" autoFocus={i === 0} checked={values.includes(value)} onChange={() => toggle(name, value)} className="size-4 shrink-0 accent-action" />{option(value)}
              </label>
            ))}
            {values.length > 0 && <button onClick={() => { change({ ...shown, [name]: [] }); close(); }} className="text-button mt-1 w-full text-left">Clear filter</button>}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="relative flex flex-wrap items-center gap-2" onKeyDown={(e) => { if (e.key === "Escape") close(); }}>
      {/* a click anywhere else closes the open list */}
      {open && <div className="fixed inset-0 z-10" onClick={close} />}
      {filter("category", "Category", categories, (value) => <CategoryName name={value as (typeof categories)[number]} />)}
      {filter("status", "Status", statuses, (value) => <StatusTag status={value} />)}
      {(shown.category.length > 0 || shown.status.length > 0) && <button onClick={() => change({ category: [], status: [] })} className="text-button">Reset</button>}
    </div>
  );
}
