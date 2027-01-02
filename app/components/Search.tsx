"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { GoalLink } from "./Header";
import { Icon } from "./Icon";

export function Search({ goals, year }: { goals: GoalLink[]; year: number }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [text, setText] = useState("");
  const [selected, setSelected] = useState(0);

  useEffect(() => {
    function openOnShortcut(event: KeyboardEvent) {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "k") return;
      event.preventDefault();
      if (!dialog.current?.open) dialog.current?.showModal();
    }
    window.addEventListener("keydown", openOnShortcut);
    return () => window.removeEventListener("keydown", openOnShortcut);
  }, []);

  // "2028 q3", "q3 2028", "2028", and "q3" are places, anything else is part of a goal title
  const words = text.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const typedYear = words.find((w) => /^20\d\d$/.test(w));
  const typedQuarter = words.find((w) => /^q[1-4]$/.test(w));
  const isPlace = words.length > 0 && words.length === (typedYear ? 1 : 0) + (typedQuarter ? 1 : 0);
  const place = { href: `/${typedYear ?? year}${typedQuarter ? `/${typedQuarter}` : ""}`, title: `Go to ${typedQuarter ? `${typedQuarter.toUpperCase()} ` : ""}${typedYear ?? year}`, year: null };
  const found = words.length ? goals.filter((g) => words.every((w) => `${g.title} ${g.year}`.toLowerCase().includes(w))) : [];
  const pages = [{ href: "/expenses", title: "Expenses", year: null }, { href: "/expenses/budget", title: "Budget", year: null }, { href: "/income", title: "Income", year: null }].filter((p) => words.length === 1 && words[0].length > 2 && p.title.toLowerCase().startsWith(words[0]));
  const results = [...(isPlace ? [place] : []), ...pages, ...found.map((g) => ({ href: `/goals/${g.id}`, title: g.title, year: g.year }))].slice(0, 8);

  function open(href: string) {
    dialog.current?.close();
    router.push(href);
  }

  function handleKey(event: React.KeyboardEvent) {
    if (event.key === "Enter" && results[selected]) { event.preventDefault(); open(results[selected].href); }
    if (event.key === "ArrowDown") { event.preventDefault(); setSelected(Math.min(selected + 1, results.length - 1)); }
    if (event.key === "ArrowUp") { event.preventDefault(); setSelected(Math.max(selected - 1, 0)); }
  }

  return (
    <>
      <button onClick={() => dialog.current?.showModal()} aria-keyshortcuts="Control+K Meta+K" className="nav-item"><Icon path="M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5L20 20" className="hidden size-4.5 lg:block" />Search<span aria-hidden className="ml-auto hidden text-xs text-muted lg:inline">⌘K</span></button>
      <dialog ref={dialog} aria-label="Search" onClose={() => { setText(""); setSelected(0); }} onClick={(e) => { if (e.target === dialog.current) dialog.current.close(); }} className="visible mx-auto mt-24 w-[32rem] max-w-[calc(100vw-2rem)] rounded-md border border-line bg-paper text-ink shadow-lg backdrop:bg-black/30">
        <div className="p-3">
          <div className="flex gap-2">
            <input autoFocus value={text} onChange={(e) => { setText(e.target.value); setSelected(0); }} onKeyDown={handleKey} role="combobox" aria-expanded={results.length > 0} aria-controls="search-results" aria-activedescendant={results[selected] ? `search-${selected}` : undefined} aria-label="Search goals or type a quarter" placeholder="Goal name, or 2028 q3" className="field" />
            <button onClick={() => dialog.current?.close()} className="text-button">Close</button>
          </div>
          <ul id="search-results" role="listbox" aria-label="Results" className="mt-2">
            {results.map((r, i) => (
              <li key={r.href} id={`search-${i}`} role="option" aria-selected={i === selected} onClick={() => open(r.href)} className={`flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-md px-3 hover:bg-hover ${i === selected ? "bg-hover font-medium" : ""}`}>
                {r.title}{r.year && <span className="text-sm text-muted">{r.year}</span>}
              </li>
            ))}
          </ul>
          <p role="status" className="px-3 text-sm text-muted">{words.length > 0 && !results.length && "Nothing found."}</p>
        </div>
      </dialog>
    </>
  );
}
