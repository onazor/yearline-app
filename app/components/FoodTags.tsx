import { itemGroup, itemName } from "@/lib/food";
import { tagStyles } from "./CategoryTag";

const style = (item: string) => (itemGroup(item) === "Eat more" ? tagStyles.green : itemGroup(item) === "Limit" ? tagStyles.orange : tagStyles.plain);
const Tag = ({ className, children }: { className: string; children: React.ReactNode }) => <span className={`inline-flex items-center gap-1 rounded-sm px-1.5 text-sm leading-5.5 ${className}`}>{children}</span>;

export const Tick = ({ className = "size-3" }: { className?: string }) => <svg aria-hidden viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.75" className={`shrink-0 ${className}`}><path d="M2.5 6.5l2.5 2.5 4.5-5.5" /></svg>;

// green is for what to eat more of, orange for what to limit, and the word says the same
export const FoodTags = ({ items, balanced, rice }: { items: string[]; balanced?: boolean; rice?: string }) => (
  <span className="flex flex-wrap gap-1">
    {balanced && <><Tag className={tagStyles.blue}><Tick />Balanced</Tag>{" "}</>}
    {/* a laptop has a column for the rice */}
    {rice && <span className="lg:hidden"><Tag className={tagStyles.plain}>{rice}</Tag></span>}
    {items.map((item) => <span key={item} className="contents"><Tag className={style(item)}>{itemName(item)}</Tag>{" "}</span>)}
  </span>
);
