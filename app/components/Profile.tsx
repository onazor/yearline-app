"use client";

import { useRef, useState } from "react";
import { saveProfile } from "@/app/profile/actions";
import { CareerLine, type Job } from "./CareerLine";
import { ErrorText } from "./ErrorText";
import { CheckIcon, Icon, landscape, person, PlusIcon } from "./Icon";
import { useSave } from "./useSave";

export type ProfileInfo = { name: string; notes: string; coverY: number; version: number; hasPhoto: boolean; hasCover: boolean };
type Picture = "photo" | "cover";
// a new file with its preview, or null for a picture that was removed
type Changes = Partial<Record<Picture, { file: Blob; url: string } | null>>;

// makes a picture small enough to save: a square of 480 px for the photo, and at most 1800 px wide for the cover
async function shrink(file: File, picture: Picture) {
  const image = await createImageBitmap(file);
  const side = Math.min(image.width, image.height);
  const [width, height] = picture === "photo" ? [side, side] : [image.width, image.height];
  const scale = Math.min(1, picture === "photo" ? 480 / side : Math.min(1800 / width, 1400 / height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const context = canvas.getContext("2d")!;
  // a JPEG has no transparent parts, so they become white
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, (image.width - width) / 2, (image.height - height) / 2, width, height, 0, 0, canvas.width, canvas.height);
  // both pictures together must stay under the 1 MB that one save can have
  const limit = picture === "photo" ? 150_000 : 700_000;
  for (const quality of [0.88, 0.75, 0.6, 0.4]) {
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", quality));
    if (blob && blob.size <= limit) return blob;
  }
  throw new Error("too large");
}

// the notes can have **bold** and *slanted* words, and three stars for both
const Notes = ({ text }: { text: string }) => text.split("\n").map((line, i) => (
  <p key={i} className="min-h-6 wrap-anywhere">
    {line.split(/(\*{1,3}[^*]+\*{1,3})/).map((part, n) => {
      const stars = n % 2 ? part.match(/^\*+/)![0].length : 0;
      return stars ? <span key={n} className={`${stars > 1 ? "font-semibold" : ""} ${stars !== 2 ? "italic" : ""}`}>{part.replace(/^\*+|\*+$/g, "")}</span> : part;
    })}
  </p>
));

// the top of Home: the cover across the page, the photo and the name with what is going on now (title and children) next to them, the notes, and the career as a line through the years
export function Profile({ profile, jobs, now, title, link, children }: { profile: ProfileInfo; jobs: Job[]; now: string; title: string; link?: React.ReactNode; children?: React.ReactNode }) {
  const [editing, setEditing] = useState<boolean>();
  const [startAt, setStartAt] = useState<"name" | "notes">("name");
  const [changes, setChanges] = useState<Changes>({});
  const [coverY, setCoverY] = useState(profile.coverY);
  const [problem, setProblem] = useState("");
  const [allNotes, setAllNotes] = useState(false);
  const { error, pending, save } = useSave();
  const files = { photo: useRef<HTMLInputElement>(null), cover: useRef<HTMLInputElement>(null) };

  const saved = { photo: profile.hasPhoto, cover: profile.hasCover };
  const src = (picture: Picture) => (changes[picture] !== undefined ? changes[picture]?.url : saved[picture] ? `/profile/${picture}?v=${profile.version}` : undefined);
  const [photo, cover] = [src("photo"), src("cover")];
  const isEmpty = !profile.name && !profile.notes && !profile.hasPhoto && !profile.hasCover;

  function open(field: "name" | "notes" = "name") {
    setCoverY(profile.coverY);
    setStartAt(field);
    setEditing(true);
  }
  function close() {
    setEditing(false);
    setChanges({});
    setProblem("");
  }
  async function choose(picture: Picture, input: HTMLInputElement) {
    const file = input.files?.[0];
    // the same file can be chosen again
    input.value = "";
    if (!file) return;
    // an empty place on the page opens the files first, and the form after that
    if (!editing) open();
    try {
      const small = await shrink(file, picture);
      setChanges((old) => ({ ...old, [picture]: { file: small, url: URL.createObjectURL(small) } }));
      setProblem("");
    } catch {
      setProblem("This picture cannot be opened. Try a JPG or PNG file.");
    }
  }
  function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    form.set("coverY", String(coverY));
    for (const picture of ["photo", "cover"] as const) if (changes[picture] !== undefined) form.set(picture, changes[picture]?.file ?? "");
    save(() => saveProfile(form), close);
  }

  const pictureButtons = (picture: Picture, name: string) => (
    <div className="form-row">
      <span className="form-label">{name}</span>
      <div className="flex flex-wrap items-center gap-2">
        {/* eslint-disable-next-line @next/next/no-img-element -- the cover already shows on the page */}
        {picture === "photo" && photo && <img src={photo} alt="Your photo" className="size-11 rounded-full border border-line bg-hover object-cover" />}
        <button type="button" onClick={() => files[picture].current?.click()} className="button">{src(picture) ? `Change ${picture}` : `Choose a ${picture}`}</button>
        {src(picture) && <button type="button" onClick={() => setChanges({ ...changes, [picture]: null })} className="text-button">Remove {picture}</button>}
      </div>
    </div>
  );
  const pencil = "M4 20l1-4.5L16.5 4a2 2 0 0 1 3 0l.5.5a2 2 0 0 1 0 3L8.5 19zM14.5 6l3.5 3.5";

  // "Ana Cruz, Teacher" shows the part after the comma on its own line
  const [name, ...role] = profile.name.split(", ");
  const isLong = profile.notes.length > 110 || profile.notes.split("\n").length > 3;

  /* eslint-disable @next/next/no-img-element -- the pictures are private and already small */
  return (
    <section aria-label="Profile" className="border-b border-line">
      {/* a cover has space left on one side only, so one number moves it sideways or up and down */}
      {cover ? <img src={cover} alt="" style={{ objectPosition: `${coverY}% ${coverY}%` }} className="h-24 w-full bg-hover object-cover sm:h-32" />
        : <button onClick={() => files.cover.current?.click()} className="flex h-20 w-full cursor-pointer items-center justify-center gap-2 border-b border-dashed border-control-border bg-sidebar text-sm text-muted -outline-offset-2 [--icon:currentColor] hover:bg-hover hover:text-ink sm:h-28"><Icon path={landscape} />Add a cover</button>}
      {(["cover", "photo"] as const).map((picture) => <input key={picture} ref={files[picture]} type="file" accept="image/*" hidden onChange={(e) => choose(picture, e.currentTarget)} />)}
      <div className="mx-auto max-w-6xl px-4 py-5 sm:px-8">
        {editing ? (
          <form onSubmit={submit} onKeyDown={(e) => { if (e.key === "Escape") close(); }} aria-label="Edit profile" className="max-w-2xl">
            <h1 className="mb-2 text-2xl sm:text-2xl">Edit profile</h1>
            {pictureButtons("cover", "Cover")}
            {cover && <div className="form-row"><label htmlFor="cover-y" className="form-label">Cover position</label><input id="cover-y" type="range" min="0" max="100" value={coverY} onChange={(e) => setCoverY(Number(e.target.value))} className="min-h-11 w-full max-w-64 text-base accent-(--main) desk:min-h-8" /></div>}
            {pictureButtons("photo", "Photo")}
            <div className="form-row"><label htmlFor="profile-name" className="form-label">Name</label><input id="profile-name" name="name" autoFocus={startAt === "name"} maxLength={80} defaultValue={profile.name} autoComplete="off" placeholder="Your name, what you do" className="field placeholder:text-muted" /></div>
            <div className="form-row"><label htmlFor="profile-notes" className="form-label">Notes</label><div><textarea id="profile-notes" name="notes" autoFocus={startAt === "notes"} rows={6} maxLength={2000} defaultValue={profile.notes} className="field py-2" /><p className="mt-1 text-sm text-muted">Write **bold** for <b className="font-semibold">bold</b>, and *slanted* for <i>slanted</i>.</p></div></div>
            <div className="mt-3 sm:pl-36">
              <ErrorText>{problem || error}</ErrorText>
              <div className="flex flex-wrap gap-2"><button disabled={pending} className="button button-primary"><CheckIcon />Save profile</button><button type="button" onClick={close} className="text-button">Cancel</button></div>
            </div>
          </form>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
              <div className="flex min-w-0 items-center gap-4">
                {photo ? <img src={photo} alt={name ? `Photo of ${name}` : "Your photo"} className="size-16 shrink-0 rounded-full border border-line bg-hover object-cover sm:size-18" />
                  : <button onClick={() => files.photo.current?.click()} aria-label="Add a photo" title="Add a photo" className="flex size-16 shrink-0 cursor-pointer items-center justify-center rounded-full border border-dashed border-control-border bg-sidebar text-muted [--icon:currentColor] hover:bg-hover hover:text-ink sm:size-18"><Icon path={person} className="size-7" /></button>}
                {name ? <h1 className="min-w-0 text-2xl wrap-anywhere sm:text-3xl">{name}{role.length > 0 && <><span className="sr-only">, </span><span className="block text-base leading-snug font-normal text-muted">{role.join(", ")}</span></>}</h1>
                  : <button onClick={() => open()} autoFocus={isEmpty && editing === false} className="min-h-11 cursor-pointer rounded-md px-2 text-left text-2xl font-bold text-muted hover:bg-hover hover:text-ink sm:text-3xl">Add your name</button>}
                {/* editing is false only after closing, so the focus goes back to the button then */}
                {!isEmpty && <button onClick={() => open()} autoFocus={editing === false} aria-label="Edit profile" title="Edit profile" className="text-button inline-flex min-w-11 shrink-0 items-center justify-center [--icon:currentColor] desk:min-w-8"><Icon path={pencil} className="size-4" /></button>}
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-x-5">{name ? <h2>{title}</h2> : <h1 className="text-lg sm:text-lg">{title}</h1>}{link}</div>
                <div className="flex flex-wrap items-center gap-x-5 text-sm">
                  {children}
                </div>
              </div>
            </div>
            {profile.notes ? (
              <div className="mt-3 text-sm leading-6">
                {/* long notes are cut on a phone, so logging stays near */}
                <div className={allNotes ? "" : "max-sm:line-clamp-3"}><Notes text={profile.notes} /></div>
                {isLong && <button onClick={() => setAllNotes(!allNotes)} aria-expanded={allNotes} className="text-button -mx-2 sm:hidden">{allNotes ? "Show less" : "Show all"}</button>}
              </div>
            ) : <button onClick={() => open("notes")} className="text-button mt-2 -ml-2 inline-flex items-center gap-2 [--icon:currentColor]"><PlusIcon />Add short notes about you</button>}
            <CareerLine jobs={jobs} now={now} />
          </>
        )}
      </div>
    </section>
  );
}
