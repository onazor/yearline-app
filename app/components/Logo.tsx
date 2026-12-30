// a "y" drawn as a rising line that ends at today, like the line on the Year page. The same drawing is in icon.svg for the browser tab, and in apple-icon.png for the home screen of a phone
export const Logo = ({ className }: { className: string }) => (
  <svg aria-hidden viewBox="4.9 4.5 22.4 22.4" className={`shrink-0 ${className}`}>
    <path d="M8.9 9.6l6.5 8.2M10.8 24.6l7.9-11.55" fill="none" strokeWidth="4" strokeLinecap="round" className="stroke-ink" />
    <circle cx="22.2" cy="7.9" r="3.1" className="fill-accent" />
  </svg>
);
