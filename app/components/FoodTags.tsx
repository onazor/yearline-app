import { itemName } from "@/lib/food";
import { tagStyles } from "./CategoryTag";

const Tag = ({ children }: { children: React.ReactNode }) => <span className={`inline-flex items-center gap-1 rounded-sm px-1.5 text-sm leading-5.5 ${tagStyles.plain}`}>{children}</span>;

export const Tick = ({ className = "size-3" }: { className?: string }) => <svg aria-hidden viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.75" className={`shrink-0 ${className}`}><path d="M2.5 6.5l2.5 2.5 4.5-5.5" /></svg>;

// all tags are plain, the owner asked for this
export const FoodTags = ({ items, balanced, rice }: { items: string[]; balanced?: boolean; rice?: string }) => (
  <span className="flex flex-wrap gap-1">
    {balanced && <><Tag><Tick />Balanced</Tag>{" "}</>}
    {/* a laptop has a column for the rice */}
    {rice && <span className="lg:hidden"><Tag>{rice}</Tag></span>}
    {items.map((item) => <span key={item} className="contents"><Tag>{itemName(item)}</Tag>{" "}</span>)}
  </span>
);
