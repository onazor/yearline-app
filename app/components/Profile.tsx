"use client";

import { useRef, useState } from "react";
import { saveProfile } from "@/app/profile/actions";
import { ErrorText } from "./ErrorText";
import { CheckIcon, Icon, PlusIcon } from "./Icon";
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

// the top of Home. The photo, the name, and what is going on now (title and children) are on the left, the cover fills the corner on the right, and the notes are under both
export function Profile({ profile, title, children }: { profile: ProfileInfo; title: string; children?: React.ReactNode }) {
  const [editing, setEditing] = useState<boolean>();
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
        <input ref={files[picture]} type="file" accept="image/*" hidden onChange={(e) => choose(picture, e.currentTarget)} />
        <button type="button" onClick={() => files[picture].current?.click()} className="button">{src(picture) ? `Change ${picture}` : `Choose a ${picture}`}</button>
        {src(picture) && <button type="button" onClick={() => setChanges({ ...changes, [picture]: null })} className="text-button">Remove {picture}</button>}
      </div>
    </div>
  );
  const pencil = "M4 20l1-4.5L16.5 4a2 2 0 0 1 3 0l.5.5a2 2 0 0 1 0 3L8.5 19zM14.5 6l3.5 3.5";
  // editing is false only after closing, so the focus goes back to the button then
  const editButton = (content: React.ReactNode, label?: string) => <button aria-label={label} title={label} onClick={() => { setCoverY(profile.coverY); setEditing(true); }} autoFocus={editing === false} aria-expanded={false} className={`text-button inline-flex shrink-0 items-center gap-2 [--icon:currentColor] ${label ? "min-w-11 justify-center desk:min-w-8" : "-mx-2"}`}>{content}</button>;

  // "Ana Cruz, Teacher" shows the part after the comma on its own line
  const [name, ...role] = profile.name.split(", ");
  // the left side starts where the rest of the page starts, also in a very wide window
  const edge = "lg:pl-[max(2rem,calc((100cqw-72rem)/2+2rem))]";
  const isLong = profile.notes.length > 110 || profile.notes.split("\n").length > 3;

  /* eslint-disable @next/next/no-img-element -- the pictures are private and already small */
  return (
    <section aria-label="Profile" className="@container border-b border-line">
      <div className={cover ? "lg:grid lg:grid-cols-[minmax(0,1fr)_44%]" : ""}>
        {/* a cover has space left on one side only, so one number moves it sideways or up and down */}
        {cover && <div className={`relative h-28 sm:h-40 lg:order-last ${editing ? "lg:h-56" : "lg:h-auto lg:min-h-56"}`}><img src={cover} alt="" style={{ objectPosition: `${coverY}% ${coverY}%` }} className="absolute inset-0 size-full bg-hover object-cover" /></div>}
        <div className={`self-center px-4 py-5 sm:px-8 lg:py-6 ${edge}`}>
          {editing ? (
            <form onSubmit={submit} onKeyDown={(e) => { if (e.key === "Escape") close(); }} aria-label="Edit profile" className="max-w-2xl">
              <h1 className="mb-2 text-2xl sm:text-2xl">Edit profile</h1>
              {pictureButtons("cover", "Cover")}
              {cover && <div className="form-row"><label htmlFor="cover-y" className="form-label">Cover position</label><input id="cover-y" type="range" min="0" max="100" value={coverY} onChange={(e) => setCoverY(Number(e.target.value))} className="min-h-11 w-full max-w-64 text-base accent-(--main) desk:min-h-8" /></div>}
              {pictureButtons("photo", "Photo")}
              <div className="form-row"><label htmlFor="profile-name" className="form-label">Name</label><input id="profile-name" name="name" autoFocus maxLength={80} defaultValue={profile.name} autoComplete="off" placeholder="Your name, what you do" className="field placeholder:text-muted" /></div>
              <div className="form-row"><label htmlFor="profile-notes" className="form-label">Notes</label><div><textarea id="profile-notes" name="notes" rows={6} maxLength={2000} defaultValue={profile.notes} className="field py-2" /><p className="mt-1 text-sm text-muted">Write **bold** for <b className="font-semibold">bold</b>, and *slanted* for <i>slanted</i>.</p></div></div>
              <div className="mt-3 sm:pl-36">
                <ErrorText>{problem || error}</ErrorText>
                <div className="flex flex-wrap gap-2"><button disabled={pending} className="button button-primary"><CheckIcon />Save profile</button><button type="button" onClick={close} className="text-button">Cancel</button></div>
              </div>
            </form>
          ) : (
            <>
              <div className="flex items-center gap-4 sm:gap-5">
                {photo && <img src={photo} alt={name ? `Photo of ${name}` : "Your photo"} className="size-18 shrink-0 rounded-full border border-line bg-hover object-cover sm:size-24" />}
                <div className="min-w-0">
                  {name ? <h1 className="text-2xl wrap-anywhere sm:text-3xl">{name}{role.length > 0 && <><span className="sr-only">, </span><span className="block text-base leading-snug font-normal text-muted sm:text-lg">{role.join(", ")}</span></>}</h1> : <h1>{title}</h1>}
                </div>
                {!isEmpty && editButton(<Icon path={pencil} className="size-4" />, "Edit profile")}
              </div>
              {name && <h2 className="mt-4">{title}</h2>}
              <div className={`flex flex-wrap items-center gap-x-5 text-sm ${name ? "mt-1" : "mt-2"}`}>
                {children}
                {isEmpty && editButton(<><PlusIcon />Add a photo, a cover, and notes about you</>)}
              </div>
            </>
          )}
        </div>
      </div>
      {!editing && profile.notes && (
        <div className={`px-4 pb-5 text-sm leading-6 sm:px-8 ${edge} ${cover ? "lg:border-t lg:border-line lg:py-4" : ""}`}>
          {/* long notes are cut on a phone, so logging stays near */}
          <div className={allNotes ? "" : "max-sm:line-clamp-3"}><Notes text={profile.notes} /></div>
          {isLong && <button onClick={() => setAllNotes(!allNotes)} aria-expanded={allNotes} className="text-button -mx-2 sm:hidden">{allNotes ? "Show less" : "Show all"}</button>}
        </div>
      )}
    </section>
  );
}
