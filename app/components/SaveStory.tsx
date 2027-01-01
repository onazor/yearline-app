"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { flushSync } from "react-dom";
import { Icon } from "./Icon";
import { Clock, type Page } from "./Wrapped";
import { loadPictures, paint } from "./story-paint";
import { allPictures } from "./story-pictures";
import { height, makeGif, makePictures, makeVideo, width, zipOf, type Moment } from "./story-files";

type Choice = "page" | "pages" | "video" | "gif";
type State = { step: "choose"; problem?: string } | { step: "work"; choice: Choice; share: number } | { step: "done"; files: File[] };
// the page that is being painted. The question is answered after a while
type Shot = { page: number; answer: string | null; clock: number };

const download = (file: File) => {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
};
// a phone keeps pictures and videos in its photos, and only its share window can put them there
const shares = (files: File[]) => matchMedia("(pointer: coarse)").matches && !!navigator.canShare?.({ files });

export function SaveStory({ year, at, storyOf, guess, right, hidden, canHide, onHide, onClose }: { year: number; at: number; storyOf: (guess: string | null) => Page[]; guess: string | null; right: string | null; hidden: boolean; canHide: boolean; onHide: (hidden: boolean) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const stop = useRef<AbortController>(null);
  const [state, setState] = useState<State>({ step: "choose" });
  const [shot, setShot] = useState<Shot | null>(null);
  const story = storyOf(shot?.answer ?? null);
  const name = `yearline-${year}`;
  const page = shot && story[shot.page];

  useEffect(() => { dialog.current?.showModal(); return () => stop.current?.abort(); }, []);

  async function make(choice: Choice) {
    const control = new AbortController();
    stop.current = control;
    // the canvas and the stage must be there before the first frame
    flushSync(() => { setState({ step: "work", choice, share: 0 }); setShot({ page: choice === "page" ? at : 0, answer: null, clock: 0 }); });
    let now: Shot = { page: -1, answer: null, clock: 0 };
    let moves: { animation: Animation; start: number }[] = [];
    let [origin, covered] = [{ x: width / 2, y: height * 0.8 }, "#ffffff"];

    function draw(ctx: CanvasRenderingContext2D, { page, time, length, isMoving }: Moment, scale: number) {
      const isQuestion = story[page].key === "quiz";
      // a single page shows the question as it is now, and the other files show the answer
      const answer = !isQuestion ? null : choice === "page" ? guess : !isMoving || time > length * 0.45 ? (guess ?? right) : null;
      const isNew = now.page !== page;
      if (isNew && now.page >= 0) {
        const dot = stage.current!.querySelector("[data-dot]")?.getBoundingClientRect();
        const box = stage.current!.getBoundingClientRect();
        origin = dot ? { x: dot.x + dot.width / 2 - box.x, y: dot.y + dot.height / 2 - box.y } : { x: width / 2, y: height * 0.8 };
        covered = story[now.page].color.background;
      }
      const clock = Math.min(time, 1400);
      if (isNew || now.answer !== answer || now.clock !== clock) { now = { page, answer, clock }; flushSync(() => setShot(now)); }
      // what is on the page from now on starts to move now
      const known = new Map(isNew ? [] : moves.map((m) => [m.animation, m.start]));
      moves = stage.current!.getAnimations({ subtree: true }).map((animation) => ({ animation, start: known.get(animation) ?? (isMoving ? time : 0) }));
      for (const { animation, start } of moves) { animation.pause(); animation.currentTime = time - start; }

      ctx.save();
      const part = Math.min(1, time / 700);
      if (isMoving && page > 0 && part < 1) {
        ctx.fillStyle = covered;
        ctx.fillRect(0, 0, width * scale, height * scale);
        ctx.beginPath();
        ctx.arc(origin.x * scale, origin.y * scale, (part < 0.5 ? 4 * part ** 3 : 1 - (2 - 2 * part) ** 3 / 2) * 800 * scale, 0, 2 * Math.PI);
        ctx.clip();
      }
      paint(ctx, stage.current!, scale);
      ctx.restore();
    }

    try {
      await loadPictures(allPictures.map((p) => `/wrapped/${p}.webp`));
      const work = { canvas: canvas.current!, story, draw, signal: control.signal, onShare: (share: number) => setState({ step: "work", choice, share }) };
      let files: File[];
      if (choice === "video") files = [await makeVideo(work, name)];
      else if (choice === "gif") files = [await makeGif(work, name)];
      else files = await makePictures(work, choice === "page" ? [at] : story.map((_, i) => i), choice === "page" ? `${name}-${String(at + 1).padStart(2, "0")}` : name);
      if (!shares(files)) {
        if (files.length > 1) files = [await zipOf(files, name)];
        download(files[0]);
      }
      setState({ step: "done", files });
    } catch (problem) {
      if (control.signal.aborted) setState({ step: "choose" });
      else { console.error(problem); setState({ step: "choose", problem: choice === "video" ? "This browser could not make the video. Update it, or try Chrome or Safari." : "That did not work. Please try again." }); }
    }
    setShot(null);
  }

  async function keep(files: File[]) {
    if (!shares(files)) return download(files[0]);
    // closing the share window is not a problem
    await navigator.share({ files }).catch((problem: Error) => { if (problem.name !== "AbortError") files.forEach(download); });
  }

  const choices: { choice: Choice; title: string; text: string; icon: string }[] = [
    { choice: "page", title: "This page", text: "One picture", icon: "M5 4h14v16H5zM5 16l4.5-4.5L19 20M15 8.500h.01" },
    { choice: "pages", title: `All ${story.length} pages`, text: "One picture for each page", icon: "M8 3h12v14H8zM16 21H4V7" },
    { choice: "video", title: "Video with music", text: "The whole story, for a phone screen", icon: "M4 5h16v14H4zM10 9l5 3-5 3z" },
    { choice: "gif", title: "GIF", text: "The whole story again and again, small and without sound", icon: "M4 12a8 8 0 0 1 14-5.300L20 9M20 4v5h-5M20 12a8 8 0 0 1-14 5.300L4 15M4 20v-5h5" },
  ];
  const percent = state.step === "work" ? Math.round(state.share * 100) : 0;

  return (
    <dialog ref={dialog} aria-labelledby="save-title" onClose={onClose} className="m-auto max-h-[calc(100dvh-2rem)] w-[min(24rem,calc(100vw-2rem))] overflow-y-auto rounded-xl bg-paper p-5 text-ink backdrop:bg-black/50">
      <div className="flex items-center justify-between"><h2 id="save-title" className="text-lg font-semibold">Save your {year}</h2><button onClick={() => dialog.current?.close()} aria-label="Close this window" className="-mr-2 flex size-11 cursor-pointer items-center justify-center rounded-full hover:bg-hover"><Icon path="M6 6l12 12M18 6L6 18" className="size-5" /></button></div>
      {state.step === "choose" && <>
        {state.problem && <p role="alert" className="mt-1 text-sm">{state.problem}</p>}
        <ul className="-mx-2 mt-2">
          {choices.map(({ choice, title, text, icon }) => <li key={choice}><button onClick={() => make(choice)} className="flex w-full cursor-pointer items-center gap-3 rounded-md px-2 py-2.5 text-left hover:bg-hover"><Icon path={icon} className="size-6 shrink-0" /><span><span className="block font-medium">{title}</span><span className="block text-sm text-muted">{text}</span></span></button></li>)}
        </ul>
        {canHide && <label className="mt-2 flex min-h-11 cursor-pointer items-center gap-2 border-t border-line pt-2 text-sm"><input type="checkbox" checked={hidden} onChange={(e) => onHide(e.target.checked)} className="size-4" />Hide the amounts in pesos</label>}
      </>}
      {state.step === "work" && <div className="mt-3 flex items-center gap-4">
        <canvas ref={canvas} aria-hidden className="w-24 shrink-0 rounded-md border border-line" style={{ aspectRatio: "9 / 16" }} />
        <div className="min-w-0 flex-1">
          <p className="font-medium">{state.choice === "video" ? "Making your video" : state.choice === "gif" ? "Making your GIF" : "Making your pictures"}</p>
          <div role="progressbar" aria-label="How much is done" aria-valuenow={percent} className="my-2 h-1.5 overflow-hidden rounded-full bg-line"><div style={{ width: `${percent}%` }} className="h-full rounded-full bg-ink" /></div>
          <p className="text-sm text-muted tabular-nums">{percent}%{(state.choice === "video" || state.choice === "gif") && ". Keep this page open."}</p>
          <button onClick={() => stop.current?.abort()} className="button mt-3 rounded-full">Cancel</button>
        </div>
      </div>}
      {state.step === "done" && <div className="mt-2">
        <p role="status">{shares(state.files) ? `Ready: ${state.files.length === 1 ? "1 file" : `${state.files.length} pictures`}.` : `Saved as ${state.files[0].name}. Look in your downloads.`}</p>
        <div className="mt-4 flex flex-wrap gap-2"><button onClick={() => keep(state.files)} className="button button-primary">{shares(state.files) ? "Save to this phone" : "Download again"}</button><button onClick={() => setState({ step: "choose" })} className="button rounded-full">Save something else</button></div>
      </div>}
      {page && <div ref={stage} aria-hidden inert style={{ width, height, background: page.color.background, color: page.color.color } as CSSProperties} className="story-stage"><Clock value={shot.clock}><div key={shot.page} className={page.key === "end" ? "h-full" : "flex h-full flex-col px-[7cqw] pt-[12cqw] pb-[10cqw]"}><div className="relative flex h-full min-h-0 flex-1 flex-col">{page.body}</div></div></Clock></div>}
    </dialog>
  );
}
