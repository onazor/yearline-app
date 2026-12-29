import type { Category } from "@/lib/budget";
import { categoryIcons } from "@/lib/category-icons";
import { Icon } from "./Icon";

export const tagStyles: Record<Category["color"], string> = {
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

export const ExpenseCategoryIcon = ({ icon, className }: { icon: string; className?: string }) => <Icon path={categoryIcons[icon] ?? categoryIcons.Label} className={className} />;

// the icon is only shown where there is room for it, and it takes the color of the text
export const CategoryTag = ({ name, color, icon }: Pick<Category, "name" | "color"> & { icon?: string }) => (
  <span className={`inline-flex items-center gap-1.5 rounded-sm px-1.5 text-sm leading-5.5 [--icon:currentColor] ${tagStyles[color]}`}>{icon && <ExpenseCategoryIcon icon={icon} className="size-3.5" />}{name}</span>
);

// the icon on a square with the color of the category
export const CategorySquare = ({ color, icon }: Pick<Category, "color" | "icon">) => <span className={`flex size-7 items-center justify-center rounded-md [--icon:currentColor] ${tagStyles[color]}`}><ExpenseCategoryIcon icon={icon} className="size-4" /></span>;
