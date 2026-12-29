const gray = "bg-(--tag-gray) text-(--tag-gray-ink)";
const blue = "bg-(--tag-blue) text-(--tag-blue-ink)";
const green = "bg-(--tag-green) text-(--tag-green-ink)";
const yellow = "bg-(--tag-yellow) text-(--tag-yellow-ink)";
const red = "bg-(--tag-red) text-(--tag-red-ink)";

const statusColors: Record<string, string> = { "On track": blue, Behind: yellow, Done: green, Okay: green, Over: red };

export const StatusTag = ({ status }: { status: string }) => (
  <span className={`inline-flex items-center gap-1.5 rounded-full px-2 text-sm leading-6 whitespace-nowrap ${statusColors[status] ?? gray}`}><span aria-hidden className="size-1.5 rounded-full bg-current opacity-60" />{status}</span>
);
