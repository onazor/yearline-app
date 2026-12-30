// a black line icon, its path is drawn on a 24 by 24 grid
export const Icon = ({ path, className = "size-4.5" }: { path: string; className?: string }) => (
  <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 text-(--icon) ${className}`}><path d={path} /></svg>
);

// in the main buttons: a plus adds something, and a tick saves it
export const PlusIcon = () => <Icon path="M12 5v14M5 12h14" className="size-4" />;
export const CheckIcon = () => <Icon path="M5 12.5l4.5 4.5L19 7.5" className="size-4" />;
