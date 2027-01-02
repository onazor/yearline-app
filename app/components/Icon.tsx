// a black line icon, its path is drawn on a 24 by 24 grid
export const Icon = ({ path, className = "size-4.5" }: { path: string; className?: string }) => (
  <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 text-(--icon) ${className}`}><path d={path} /></svg>
);

// in the main buttons: a plus adds something, and a tick saves it
export const PlusIcon = () => <Icon path="M12 5v14M5 12h14" className="size-4" />;
export const CheckIcon = () => <Icon path="M5 12.5l4.5 4.5L19 7.5" className="size-4" />;
export const DownloadIcon = () => <Icon path="M12 4v11M7.5 10.5L12 15l4.5-4.5M4 20h16" className="size-4" />;

// the empty places for the cover and the photo on Home
export const landscape = "M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM3 17l5-5 4 4 3-3 6 5M15.5 8.5h.01";
export const person = "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20.5a7.5 7.5 0 0 1 15 0";

// the goals, expenses, and food in the menu and on the Settings page
export const calendar = "M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM3 10h18M8 3v4M16 3v4";
export const checkedCalendar = `${calendar}M9 15.5l2 2 4-4`;
export const table = "M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM3 9.5h18M3 15h18M9.5 9.5V20";
export const incoming = "M12 3v11M7.5 9.5L12 14l4.5-4.5M4 14v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4";
export const cutlery = "M5 3v5a2.5 2.5 0 0 0 5 0V3M7.5 3v18M18.5 21V3c-3 1-4 4-4 7v3h4";
