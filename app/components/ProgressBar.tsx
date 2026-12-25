// the text next to the bar says the same thing, so screen readers skip it
export function ProgressBar({ share }: { share: number }) {
  return <div aria-hidden className="mt-2 h-1 max-w-64 bg-line"><div className="h-full bg-ink" style={{ width: `${Math.min(100, Math.max(0, share * 100))}%` }} /></div>;
}
