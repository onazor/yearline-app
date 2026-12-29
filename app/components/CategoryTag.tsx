import type { Category } from "@/lib/budget";
import { Icon } from "./Icon";

const colors: Record<Category["color"], string> = {
  plain: "bg-(--tag-plain) text-(--tag-gray-ink)",
  gray: "bg-(--tag-gray) text-(--tag-gray-ink)",
  brown: "bg-(--tag-brown) text-(--tag-brown-ink)",
  orange: "bg-(--tag-orange) text-(--tag-orange-ink)",
  yellow: "bg-(--tag-yellow) text-(--tag-yellow-ink)",
  green: "bg-(--tag-green) text-(--tag-green-ink)",
  blue: "bg-(--tag-blue) text-(--tag-blue-ink)",
  purple: "bg-(--tag-purple) text-(--tag-purple-ink)",
  pink: "bg-(--tag-pink) text-(--tag-pink-ink)",
  red: "bg-(--tag-red) text-(--tag-red-ink)",
};

export const CategoryTag = ({ name, color }: Pick<Category, "name" | "color">) => <span className={`inline-block rounded-sm px-1.5 text-sm leading-5.5 ${colors[color]}`}>{name}</span>;

const briefcase = "M5 7h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2zM8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18";
const book = "M12 6v14M12 6C10 4.5 7 4 3 4v14c4 0 7 .5 9 2 2-1.5 5-2 9-2V4c-4 0-7 .5-9 2z";
const icons: Record<string, string> = {
  Food: "M7 3v18M4 3v5a3 3 0 0 0 6 0V3M17 21v-7M17 14c-2 0-3-2-3-5.5S15.5 3 17 3z",
  Personal: "M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4 21c0-4 3.5-6 8-6s8 2 8 6",
  Home: "M4 11l8-7 8 7M6 9.5V20h12V9.5M10 20v-6h4v6",
  Technology: "M6 5h12a1 1 0 0 1 1 1v9H5V6a1 1 0 0 1 1-1zM2.5 19h19L19 15H5z",
  Transportation: "M5 11l1.5-4.5A2 2 0 0 1 8.4 5h7.2a2 2 0 0 1 1.9 1.5L19 11M4 11h16v6H4zM6 17v2M18 17v2M7.5 14h.01M16.5 14h.01",
  "Family Support": "M8 5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM17 9a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM2.5 20c0-4 2-6.5 5.5-6.5s5.5 2.5 5.5 6.5M15.5 16.2c3.5-1 6 .8 6 3.8",
  Health: "M4 8h16v12H4zM9 8V5h6v3M12 11v6M9 14h6",
  Grocery: "M3 4h2.5l2.5 11h10l2-7.5H6.5M9.5 19.5h.01M16.5 19.5h.01",
  Entertainment: "M4 7h16v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4zM14 7.5v9",
  Hygiene: "M12 3.5c3.5 4.5 5.5 7 5.5 10a5.5 5.5 0 0 1-11 0c0-3 2-5.5 5.5-10z",
  Dating: "M12 20.5l-7.6-7.6a5 5 0 0 1 7.1-7.1l.5.5.5-.5a5 5 0 0 1 7.1 7.1z",
  Shopping: "M5 8h14l1 12H4zM8.5 10.5V7a3.5 3.5 0 0 1 7 0v3.5",
  Gift: "M4 9h16v4H4zM5.5 13v7h13v-7M12 9v11M12 9C8 9 6.5 4 9.5 4 11.5 4 12 9 12 9s.5-5 2.5-5C17.5 4 16 9 12 9z",
  Fitness: "M7 6v12M17 6v12M3.5 9v6M20.5 9v6M7 12h10",
  Work: briefcase,
  Birthday: "M4 20h16v-7H4zM4 16.5c2.7 1.5 5.3-1.5 8 0s5.3 1.5 8 0M12 13V9M12 5.5v.01",
  Learning: "M2 9.5L12 5l10 4.5L12 14zM6 11.5V16c3 2.5 9 2.5 12 0v-4.5M22 9.5V15",
  Organization: "M12 3l9 5-9 5-9-5zM3 12.5l9 5 9-5M3 16.5l9 5 9-5",
  Debt: "M3 6h18v12H3zM3 10h18M7 14.5h3",
  Book: book,
  Academic: book,
};
// a new category gets a label
const label = "M4 4h8l8.5 8.5-8 8L4 12zM8 8h.01";

export const ExpenseCategoryIcon = ({ name }: { name: string }) => <Icon path={icons[name] ?? label} />;
