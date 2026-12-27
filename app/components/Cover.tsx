"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { Step } from "@/lib/goals";

// the picture of an idea's link, such as a book cover, which is looked up once for each link
export function Cover({ idea }: { idea: Step }) {
  const router = useRouter();
  const [broken, setBroken] = useState("");
  const isNew = !!idea.link && idea.previewLink !== idea.link;

  useEffect(() => {
    if (isNew) fetch(`/preview/${idea.id}`, { method: "POST" }).then(() => router.refresh(), () => {});
  }, [isNew, idea.id, idea.link, router]);

  if (isNew) return <div aria-hidden className="mt-1.5 h-21 w-14 shrink-0 animate-pulse rounded-sm bg-hover motion-reduce:animate-none" />;
  if (!idea.image || broken === idea.image) return null;
  // eslint-disable-next-line @next/next/no-img-element -- the picture can be on any site, and is already small
  return <img src={idea.image} alt="" referrerPolicy="no-referrer" loading="lazy" onError={() => setBroken(idea.image)} className="mt-1.5 h-21 w-14 shrink-0 rounded-sm bg-hover object-cover" />;
}

export function Description({ text, title }: { text: string; title: string }) {
  const [open, setOpen] = useState(false);
  if (!text) return null;
  const isLong = text.length > 180;
  return (
    <div className="max-w-2xl text-sm text-muted">
      <p className={`whitespace-pre-line wrap-anywhere ${isLong && !open ? "line-clamp-2" : ""}`}>{text}</p>
      {isLong && <button onClick={() => setOpen(!open)} aria-expanded={open} aria-label={`${open ? "Show less" : "Show more"}, ${title}`} className="text-button -ml-2">{open ? "Show less" : "Show more"}</button>}
    </div>
  );
}
