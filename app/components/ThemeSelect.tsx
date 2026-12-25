"use client";

import { saveTheme } from "@/app/actions";
import { ErrorText } from "./ErrorText";
import { useSave } from "./useSave";

export function ThemeSelect({ theme }: { theme: string }) {
  const { error, pending, save } = useSave();

  function change(event: React.ChangeEvent<HTMLSelectElement>) {
    const next = event.target.value;
    save(() => saveTheme(next));
  }

  return (
    <div className="max-w-64">
      <label className="label">Theme on this device<select key={theme} defaultValue={theme} onChange={change} disabled={pending} className="field text-ink"><option value="">Light</option><option value="dark">Dark</option><option value="device">Same as the device</option></select></label>
      <ErrorText>{error}</ErrorText>
    </div>
  );
}
