// the text next to the bar says the same thing, so screen readers skip it
export function ProgressBar({ share, className = "" }: { share: number; className?: string }) {
  return <div aria-hidden className={`h-1 overflow-hidden rounded-full bg-line ${className}`}><div className="h-full rounded-full bg-accent transition-[width] duration-300 motion-reduce:transition-none" style={{ width: `${Math.min(1, Math.max(0, share)) * 100}%` }} /></div>;
}
