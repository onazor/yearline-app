"use client";

import { usePathname, useRouter } from "next/navigation";
import { categories } from "@/lib/schema";

export const statuses = ["On track", "Behind", "Not started", "Done", "Paused", "Dropped"];

// the filters are saved in the URL, so a filtered page can be bookmarked
export function Filters({ category, status }: { category: string; status: string }) {
  const router = useRouter();
  const pathname = usePathname();

  function change(next: { category: string; status: string }) {
    const query = new URLSearchParams(Object.entries(next).filter(([, value]) => value));
    router.replace(`${pathname}?${query}`, { scroll: false });
  }

  return (
    <div className="flex gap-3 max-sm:basis-full">
      <label className="label flex flex-1 items-center gap-2">Category
        <select value={category} onChange={(e) => change({ category: e.target.value, status })} className="field text-ink"><option value="">All</option>{categories.map((c) => <option key={c}>{c}</option>)}</select>
      </label>
      <label className="label flex flex-1 items-center gap-2">Status
        <select value={status} onChange={(e) => change({ category, status: e.target.value })} className="field text-ink"><option value="">All</option>{statuses.map((s) => <option key={s}>{s}</option>)}</select>
      </label>
    </div>
  );
}
