"use client";

import { useState } from "react";
import { deleteHabit, moveHabit } from "@/app/food/actions";
import { ErrorText } from "./ErrorText";
import { useSave } from "./useSave";

// a moved habit starts again in its new place, and gets the focus there
let moved = "";

// moves a habit to the other group, and deletes a habit that was added in the app
export function HabitMenu({ habit, name, isFocus, isOwn }: { habit: string; name: string; isFocus: boolean; isOwn: boolean }) {
  const [open, setOpen] = useState<boolean>();
  const [asking, setAsking] = useState(false);
  const { error, pending, save } = useSave();
  const other = isFocus ? "Other habits" : "Focus";
  function close() { setOpen(false); setAsking(false); document.getElementById(`menu-${habit}`)?.focus(); }

  return (
    // with a mouse, the button lies over the end of the cell, so the name keeps the full width
    <div className="relative shrink-0 desk:absolute desk:right-0" onKeyDown={(e) => { if (e.key === "Escape") close(); }}>
      <button id={`menu-${habit}`} autoFocus={moved === habit} onClick={() => setOpen(true)} aria-haspopup="dialog" aria-expanded={!!open} aria-label={`Options, ${name}, in ${isFocus ? "Focus" : "Other habits"}`} className={`text-button flex min-w-11 items-center justify-center desk:min-h-6 desk:min-w-7 desk:bg-paper ${open ? "" : "row-actions"}`}><svg aria-hidden viewBox="0 0 16 16" fill="currentColor" className="size-4"><circle cx="3" cy="8" r="1.3" /><circle cx="8" cy="8" r="1.3" /><circle cx="13" cy="8" r="1.3" /></svg></button>
      {open && (
        <>
          {/* a click anywhere else closes the list */}
          <div className="fixed inset-0 z-10" onClick={close} />
          <div role="dialog" aria-label={`Options, ${name}`} className="absolute top-full right-0 z-20 mt-1 w-60 rounded-md border border-line bg-paper p-1.5 text-sm shadow-lg">
            {asking ? (
              <div className="p-1.5">
                <p>Delete this habit and its target? Your food log stays the same.</p>
                <div className="mt-2 flex gap-1"><button autoFocus disabled={pending} onClick={() => save(() => deleteHabit(habit), () => document.getElementById("add-habit")?.focus())} className="button">Delete habit</button><button onClick={close} className="text-button">Cancel</button></div>
              </div>
            ) : (
              <>
                <button autoFocus disabled={pending} onClick={() => { moved = habit; save(() => moveHabit(habit, !isFocus)); }} className="flex min-h-11 w-full cursor-pointer items-center rounded-md px-2 hover:bg-hover desk:min-h-8">Move to {other}</button>
                {isOwn && <button onClick={() => setAsking(true)} className="flex min-h-11 w-full cursor-pointer items-center rounded-md px-2 hover:bg-hover desk:min-h-8">Delete</button>}
              </>
            )}
            <ErrorText>{error}</ErrorText>
          </div>
        </>
      )}
    </div>
  );
}
