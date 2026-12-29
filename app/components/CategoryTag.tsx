import type { Category } from "@/lib/budget";
import { categoryIcons } from "@/lib/category-icons";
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

export const ExpenseCategoryIcon = ({ icon }: { icon: string }) => <Icon path={categoryIcons[icon] ?? categoryIcons.Label} />;
