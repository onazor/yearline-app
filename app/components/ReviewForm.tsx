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

  return (
    <form onSubmit={submit} onChange={() => setSaved(false)} className="space-y-4">
      <label className="label">What went well?<textarea name="wentWell" rows={3} defaultValue={review?.wentWell} className="field py-2 text-ink" /></label>
      <label className="label">What got in the way?<textarea name="gotInTheWay" rows={3} defaultValue={review?.gotInTheWay} className="field py-2 text-ink" /></label>
      <label className="label">What should I change?<textarea name="toChange" rows={3} defaultValue={review?.toChange} className="field py-2 text-ink" /></label>
      <ErrorText>{error}</ErrorText>
      <div className="flex items-center gap-3"><button disabled={pending} className="button button-primary">Save review</button><p role="status" className="text-sm text-muted">{saved && "Saved."}</p></div>
    </form>
  );
}
