import type { categories } from "@/lib/schema";

type Category = (typeof categories)[number];

// drawn on a 24 by 24 grid: a book, a briefcase, a dumbbell, a peso coin, a heart, and a person
const icons: Record<Category, string> = {
  Learning: "M12 6v14M12 6C10 4.5 7 4 3 4v14c4 0 7 .5 9 2 2-1.5 5-2 9-2V4c-4 0-7 .5-9 2z",
  Career: "M5 7h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2zM8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18",
  Health: "M7 6v12M17 6v12M3.5 9v6M20.5 9v6M7 12h10",
  Finance: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM10 17V7.5h2.5a2.75 2.75 0 0 1 0 5.5H10M7.5 10.25h9",
  Relationship: "M12 20.5l-7.6-7.6a5 5 0 0 1 7.1-7.1l.5.5.5-.5a5 5 0 0 1 7.1 7.1z",
  Personal: "M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4 21c0-4 3.5-6 8-6s8 2 8 6",
};

export const CategoryName = ({ name }: { name: Category }) => (
  <span className="inline-flex items-center gap-2">
    <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-[1.1em] shrink-0 text-(--icon)"><path d={icons[name]} /></svg>{name}
  </span>
);
