"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import type { Category } from "@/lib/budget";
import { ExpenseCategoryIcon, tagStyles } from "./CategoryTag";

// the current tab has the color and icon of its category. One line that scrolls on a phone, and all categories at once on a laptop
export function CategoryTabs({ tabs, current }: { tabs: { name: string; href: string; color?: Category["color"]; icon?: string }[]; current: string }) {
  const nav = useRef<HTMLElement>(null);
  useEffect(() => {
    const tab = nav.current?.querySelector<HTMLElement>("[aria-current]");
    if (tab) nav.current!.scrollLeft = tab.offsetLeft - 60;
  }, [current]);
  return (
    <nav ref={nav} aria-label="Categories" className="relative flex gap-0.5 max-lg:-mx-4 max-lg:overflow-x-auto max-lg:px-4 sm:max-lg:-mx-8 sm:max-lg:px-8 lg:-mx-2.5 lg:flex-wrap">
      {tabs.map((tab) => <Link key={tab.name} href={tab.href} scroll={false} aria-current={tab.name === current ? "page" : undefined} className={`flex min-h-11 shrink-0 items-center rounded-full px-2.5 text-sm hover:bg-hover desk:min-h-7.5 ${tab.name !== current ? "text-muted" : tab.color ? `gap-1.5 font-medium [--icon:currentColor] ${tagStyles[tab.color]}` : "bg-hover font-medium"}`}>{tab.name === current && tab.icon && <ExpenseCategoryIcon icon={tab.icon} className="size-4" />}{tab.name}</Link>)}
    </nav>
  );
}
