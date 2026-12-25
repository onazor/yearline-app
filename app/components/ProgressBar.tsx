// small targets show one block for each run or book, and larger ones show a bar
// the text next to it says the same thing, so screen readers skip it
export function ProgressBar({ total, target }: { total: number; target: number }) {
  const blocks = Math.ceil(Math.max(total, target));
  if (blocks > 20) return <Bar share={total / target} className="mt-1.5 h-2.5 max-w-80" />;
  return <div aria-hidden className="mt-1.5 flex max-w-80 gap-0.5">{Array.from({ length: blocks }, (_, i) => <Bar key={i} share={total - i} className="h-2.5 max-w-10 flex-1" />)}</div>;
}

function Bar({ share, className }: { share: number; className: string }) {
  return <div aria-hidden className={`overflow-hidden rounded-[3px] bg-soft ${className}`}><div className="h-full bg-mark transition-[width] duration-300 motion-reduce:transition-none" style={{ width: `${Math.min(1, Math.max(0, share)) * 100}%` }} /></div>;
}
