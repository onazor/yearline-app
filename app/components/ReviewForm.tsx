"use client";

import { useState } from "react";
import { saveReview } from "@/app/actions";
import { ErrorText } from "./ErrorText";
import { useSave } from "./useSave";

type Review = { wentWell: string; gotInTheWay: string; toChange: string };

export function ReviewForm({ year, month, review }: { year: number; month: number; review?: Review }) {
  const { error, pending, save } = useSave();
  const [saved, setSaved] = useState(false);

  function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    save(() => saveReview(year, month, form), () => setSaved(true));
  }

  const field = (name: keyof Review, question: string) => <label className="block text-sm font-medium">{question}<textarea name={name} rows={4} defaultValue={review?.[name]} className="field mt-1 py-2 font-normal" /></label>;

  return (
    <form onSubmit={submit} onChange={() => setSaved(false)} className="space-y-4 bg-sidebar p-3">
      {field("wentWell", "What went well?")}
      {field("gotInTheWay", "What got in the way?")}
      {field("toChange", "What should I change?")}
      <ErrorText>{error}</ErrorText>
      <div className="flex items-center gap-3"><button disabled={pending} className="button button-primary">Save review</button><p role="status" className="text-sm text-muted">{saved && "Saved."}</p></div>
    </form>
  );
}
