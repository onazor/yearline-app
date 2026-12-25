"use client";

import { useRouter } from "next/navigation";
import { bringForward } from "@/app/actions";
import { ErrorText } from "./ErrorText";
import { useSave } from "./useSave";

export type OldGoal = { id: number; title: string; info: string; checked: boolean; alreadyThere: boolean };

export function BringForwardForm({ year, goals }: { year: number; goals: OldGoal[] }) {
  const router = useRouter();
  const { error, pending, save } = useSave();

  function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    save(() => bringForward(year, form), () => router.push(`/${year}`));
  }

  return (
    <form onSubmit={submit} className="mt-6">
      <ul>
        {goals.map((g) => (
          <li key={g.id} className="border-t border-line">
            <label className="flex min-h-11 items-center gap-3 py-2">
              <input type="checkbox" name="goal" value={g.id} defaultChecked={g.checked} disabled={g.alreadyThere} className="size-5 shrink-0 accent-mark" />
              <span><span className="font-semibold">{g.title}</span><span className="block text-sm text-muted">{g.alreadyThere ? `Already in ${year}` : g.info}</span></span>
            </label>
          </li>
        ))}
      </ul>
      <ErrorText>{error}</ErrorText>
      <button disabled={pending} className="button button-primary mt-4">Bring to {year}</button>
    </form>
  );
}
