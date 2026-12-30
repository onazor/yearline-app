"use client";

import { useState } from "react";
import { saveTheme } from "@/app/actions";
import { ErrorText } from "./ErrorText";
import { useSave } from "./useSave";

const themes = [["", "Light"], ["dark", "Dark"], ["device", "Same as device"]];

// a small drawing of a page: the sidebar, a title, and two lines. The colors are fixed, because each drawing shows its own theme
const Preview = ({ dark }: { dark: boolean }) => (
  <span className={`flex flex-1 ${dark ? "bg-[#191919]" : "bg-white"}`}>
    <span className={`w-1/4 ${dark ? "bg-[#2f2f2f]" : "bg-[#efefed]"}`} />
    <span className="flex-1 space-y-1.5 p-1.5 sm:p-2"><span className={`block h-2 w-2/3 rounded-xs ${dark ? "bg-[#e3e2e0]" : "bg-[#37352f]"}`} /><span className={`block h-1 rounded-xs ${dark ? "bg-[#5a5a5a]" : "bg-[#d3d2ce]"}`} /><span className="block h-1 w-3/4 rounded-xs bg-[#2383e2]" /></span>
  </span>
);

export function ThemePicker({ theme }: { theme: string }) {
  const { error, pending, save } = useSave();
  const [next, setNext] = useState(theme);
  // the new choice shows right away, and goes back to the old one when saving fails
  const chosen = pending ? next : theme;

  return (
    <>
      <div role="radiogroup" aria-label="Theme on this device" className="grid max-w-xl grid-cols-3 gap-2 sm:gap-3">
        {themes.map(([value, name]) => (
          <label key={value} className="choice flex-col items-stretch rounded-md p-2">
            <span aria-hidden className="flex h-16 overflow-hidden rounded-sm border border-control-border sm:h-20">{value !== "dark" && <Preview dark={false} />}{value && <Preview dark />}</span>
            <span className="flex items-start gap-2 leading-snug max-sm:flex-col max-sm:gap-1"><input type="radio" name="theme" value={value} checked={chosen === value} onChange={() => { setNext(value); save(() => saveTheme(value)); }} className="mt-0.5 size-4 shrink-0 accent-(--main) outline-none" />{name}</span>
          </label>
        ))}
      </div>
      <ErrorText>{error}</ErrorText>
    </>
  );
}
