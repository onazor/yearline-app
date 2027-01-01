import Link from "next/link";
import { monthOf, yearOf } from "@/lib/progress";
import { wrappedIsOut } from "@/lib/wrapped";
import { Icon } from "./Icon";
import { Logo } from "./Logo";

// on Home from December 25 to the end of January, when a year ends and people look back
export function WrappedLink({ now }: { now: string }) {
  const year = monthOf(now) === 1 ? yearOf(now) - 1 : yearOf(now);
  if (!wrappedIsOut(year, now)) return null;
  return (
    <section aria-label={`${year} Wrapped`} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b border-line py-4">
      <div className="flex items-center gap-3"><Logo className="size-8" /><div><h2>Your {year} Wrapped is ready</h2><p className="text-sm text-muted">Your year as a short story, with music</p></div></div>
      <Link href={`/${year}/wrapped`} className="button button-primary"><Icon path="M8 5l11 7-11 7z" className="size-4" />Play</Link>
    </section>
  );
}
