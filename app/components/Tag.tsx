import type { categories } from "@/lib/schema";

const gray = "bg-(--tag-gray) text-(--tag-gray-ink)";
const blue = "bg-(--tag-blue) text-(--tag-blue-ink)";
const green = "bg-(--tag-green) text-(--tag-green-ink)";
const yellow = "bg-(--tag-yellow) text-(--tag-yellow-ink)";
const orange = "bg-(--tag-orange) text-(--tag-orange-ink)";
const pink = "bg-(--tag-pink) text-(--tag-pink-ink)";
const purple = "bg-(--tag-purple) text-(--tag-purple-ink)";

const categoryColors = { Learning: blue, Career: purple, Health: green, Finance: yellow, Relationship: pink, Personal: orange };
const statusColors: Record<string, string> = { "On track": blue, Behind: yellow, Done: green };

export const CategoryTag = ({ name }: { name: (typeof categories)[number] }) => <span className={`inline-block rounded-sm px-1.5 text-sm leading-6 font-normal ${categoryColors[name]}`}>{name}</span>;

export const StatusTag = ({ status }: { status: string }) => (
  <span className={`inline-flex items-center gap-1.5 rounded-full px-2 text-sm leading-6 whitespace-nowrap ${statusColors[status] ?? gray}`}><span aria-hidden className="size-1.5 rounded-full bg-current opacity-60" />{status}</span>
);
