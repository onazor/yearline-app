"use client";

import { useState } from "react";
import { saveReview } from "@/app/actions";
import { ErrorText } from "./ErrorText";
import { useSave } from "./useSave";
import { CheckIcon } from "./Icon";

type Review = { wentWell: string; gotInTheWay: string; toChange: string };

export function ReviewForm({ year, month, review }: { year: number; month: number; review?: Review }) {
  const { error, pending, save } = useSave();
  // empty before the first change
  const [state, setState] = useState<"" | "changed" | "saved">("");

  // leaving a field also saves, so the notes are not lost when another month is opened
  function submit(form: HTMLFormElement) {
    const data = new FormData(form);
    setState("saved");
    save(async () => { const message = await saveReview(year, month, data); if (message) setState("changed"); return message; });
  }

  const field = (name: keyof Review, question: string) => <label className="block text-sm font-medium">{question}<textarea name={name} rows={4} defaultValue={review?.[name]} className="field mt-1 py-2 font-normal" /></label>;

  return (
    <form onSubmit={(e) => { e.preventDefault(); submit(e.currentTarget); }} onChange={() => setState("changed")} onBlur={(e) => { if (state === "changed") submit(e.currentTarget); }} className="space-y-4 bg-sidebar p-3">
      {field("wentWell", "What went well?")}
      {field("gotInTheWay", "What got in the way?")}
      {field("toChange", "What should I change?")}
      <ErrorText>{error}</ErrorText>
      <div className="flex items-center gap-3"><button className="button button-primary"><CheckIcon />Save review</button><p role="status" className="text-sm text-muted">{state === "changed" ? "Not saved yet." : state === "saved" && !pending && !error ? "Saved." : ""}</p></div>
    </form>
  );
}
